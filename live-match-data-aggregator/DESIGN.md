# Design Document — Live Sports Match Data Aggregator

## 1. Database Choice

**MySQL 8.x (InnoDB)** with **Sequelize v6** was selected because the problem centers on relational integrity, deterministic concurrency control, and durable idempotency:

- **ACID transactions and row-level locking (`SELECT ... FOR UPDATE`)** in InnoDB serialize concurrent updates per provider match cleanly without external lock services.
- **Unique constraints** enforce webhook idempotency (`(provider, delivery_id)`) and commentary ball uniqueness (`(provider_match_id, ball_id)`) at the storage layer.
- **Sequelize migrations and seeders** provide repeatable schema setup across local development and test environments.

## 2. Data Model

Five InnoDB tables store match mappings, independent provider state, and idempotency records:

1. `matches` (`id`, `name`, timestamps): Stores client-visible matches (e.g., `match-1001`).
2. `provider_matches` (`id`, `match_id`, `provider`, `provider_match_id`, timestamps): Maps each provider's match ID to the internal match. Enforces `UNIQUE (provider, provider_match_id)` and `UNIQUE (match_id, provider)`. `provider_match_id` uses `utf8mb4_bin` collation to avoid case-insensitive collisions.
3. `score_snapshots` (`id`, `provider_match_id`, `sequence`, `revision`, `status`, `innings`, `runs`, `wickets`, `overs`, `provider_timestamp`, timestamps): Stores the latest accepted scoreboard per provider match (`UNIQUE (provider_match_id)`). `sequence` is `BIGINT` (compared via `BigInt` in TypeScript to avoid JS precision loss); `overs` is stored as an opaque string.
4. `commentary` (`id`, `provider_match_id`, `ball_id`, `sequence`, `revision`, `innings`, `over`, `ball`, `text`, `occurred_at`, timestamps): Stores one row per logical ball (`UNIQUE (provider_match_id, ball_id)`, `INDEX (provider_match_id, sequence)`).
5. `webhook_deliveries` (`id`, `provider`, `delivery_id`, `provider_match_id`, `processed_at`): Records processed push deliveries (`UNIQUE (provider, delivery_id)`).

## 3. Concurrency

Both push and poll ingestion execute inside a Sequelize transaction at `READ COMMITTED` isolation level and acquire an exclusive row lock on the `provider_matches` row (`lock: transaction.LOCK.UPDATE`) before reading or modifying `webhook_deliveries`, `score_snapshots`, or `commentary`.

Locking `provider_matches` (which always exists from seed/config) prevents race conditions even when `score_snapshots` or `commentary` rows do not exist yet, and guarantees that two concurrent updates for the same provider match are serialized so older snapshots or lower revisions cannot overwrite newer state.

## 4. Idempotency

Webhook idempotency is enforced by `webhook_deliveries` with `UNIQUE (provider, delivery_id)`. Delivery registration happens **inside the same database transaction** as the snapshot and commentary updates:

- If `deliveryId` already exists, the transaction returns `duplicate` without modifying state.
- If a concurrent request races past the initial check or triggers `uq_webhook_deliveries_provider_delivery_id`, the transaction rolls back and the unique constraint error on `webhook_deliveries` is handled as a duplicate (unrelated DB errors still fail and propagate).

For polling, idempotency comes from the `(sequence, revision)` snapshot check and the `(provider_match_id, ball_id)` + `revision` check on commentary, so repeated identical polls are no-ops.

## 5. Push vs. Polling

- **Provider A (Push):** `POST /webhooks/provider-a` validates the payload with `express-validator` (requiring `provider-a`, `deliveryId`, `occurredAt`, `providerMatchId`, and at least one of `snapshot` or `commentary`), then calls `ingestProviderUpdate` with `deliveryId`.
- **Provider B (Poll):** `PollingWorker` runs inside the aggregator process on a configurable interval (`POLL_INTERVAL_MS`, default 5s) using `setTimeout` scheduled *after* the previous cycle finishes (preventing overlapping cycles). It fetches `/score` and `/commentary` independently via Axios with a timeout, validates responses at runtime, and calls the exact same `ingestProviderUpdate` function without `deliveryId`.

## 6. Provider Precedence and Conflict Handling

Provider A and Provider B states are stored independently (`sequence` numbers are never compared across providers, and timestamps are never used to decide winners). Read APIs apply a deterministic `PRIMARY_PROVIDER` rule (default `provider-a`):

1. If the primary provider has a stored `score_snapshots` row, return its score and commentary.
2. Otherwise, if the fallback provider has a stored `score_snapshots` row, return the fallback provider's score and commentary.
3. Otherwise, return `status: "scheduled"`, `null` score fields, and commentary from the primary provider.

**Limitation:** If the fallback provider is served initially and the primary provider later sends its first update, the client-visible score and commentary will switch to the primary provider. Automatic failover when the primary provider stops updating after having supplied data is not implemented; its last good state continues to be served.

## 7. Failure Recovery

- **Crash before commit:** MySQL rolls back the incomplete transaction. Neither `webhook_deliveries` nor score/commentary changes are persisted, so the provider's retry with the same `deliveryId` is processed cleanly.
- **Crash after commit, before HTTP 200 acknowledgement:** The state and `deliveryId` are already committed. When Provider A retries with the same `deliveryId`, the aggregator detects the existing `webhook_deliveries` row and returns `HTTP 200` without modifying state.
- **Provider B errors (e.g., HTTP 503 or timeout):** Score and commentary polls are wrapped in independent `try/catch` blocks. Errors are logged and the last good stored state in MySQL remains available to clients; the worker continues polling on the next cycle.
- **Application restart:** All state lives in MySQL. Restarting the process reconnects to MySQL and immediately serves previously stored score, status, commentary, and `webhook_deliveries` idempotency.

## 8. Caching

In-memory or external caching is intentionally omitted for the current single-instance, single-match scope because MySQL primary/indexed lookups easily handle local read traffic without risking stale reads.

For heavy read traffic, a short-TTL read-through cache (e.g., 1–2s in Redis) or HTTP `ETag` / `Cache-Control` headers could be added in front of `GET /matches/:id/score` and `GET /matches/:id/commentary`. The primary risk is serving stale scores or missing a live wicket/correction during the TTL window unless writes actively invalidate or version-bump the cache key.

## 9. First Expected Bottleneck

Under growing load, the first bottlenecks would be:

1. **Full commentary polling & read queries:** Polling Provider B's entire commentary list on every tick and returning all balls on `GET /matches/:id/commentary` grows linearly with match length (~300+ balls in T20, ~600+ in ODI).
2. **MySQL connection pool & read traffic:** Uncached client reads hitting MySQL directly on every poll/refresh will saturate the connection pool before write ingestion does.
3. **Row-lock contention:** High-frequency concurrent webhooks for the same `provider_matches` row serialize on `SELECT ... FOR UPDATE`.

## 10. Future Scalability

For hundreds of concurrent live matches and heavy read traffic:

- **Hundreds of concurrent matches:** Partition polling work across matches (with cursor/incremental commentary fetching such as `sinceSequence` if supported by providers) and shard/batch ingestion workers.
- **Heavy read traffic & fan-out:** Add read replicas, Redis caching with write-through/invalidation on snapshot commit, and WebSockets/SSE for push fan-out to clients instead of client polling.
- **Multiple aggregator instances:** Move `PollingWorker` out of the API process into a dedicated worker with leader election or match-lease partitioning so multiple instances do not duplicate polls.
- **Automatic failover & observability:** Track provider health/staleness metrics, add circuit breakers and structured logging/metrics (Prometheus/OpenTelemetry), and optionally store historical snapshots/audit trails if replay or historical corrections are required.
