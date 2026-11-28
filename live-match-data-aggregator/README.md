# Live Sports Match Data Aggregator

A Node.js + TypeScript backend service that ingests live cricket match scores and ball-by-ball commentary from two unreliable providers (push webhook and HTTP polling), persists state in MySQL 8 via Sequelize, and serves consistent client-facing REST APIs.

## Technology Stack

- **Runtime & Language:** Node.js (LTS), TypeScript (strict mode)
- **Web Framework:** Express.js + `express-validator`
- **Database & ORM:** MySQL 8.x (InnoDB), Sequelize v6, `mysql2`
- **HTTP Client:** Axios
- **Testing:** Jest + Supertest

## Architecture

```text
Provider A Mock (Push) ──POST /webhooks/provider-a──┐
                                                    ├──> Shared Ingestion Service ──> MySQL 8 (InnoDB)
Provider B Mock (Poll) <──HTTP GET (Poller Worker)──┘                                      ▲
                                                                                           │
Client ───────────────────GET /matches*────────────────────────────────────────────────────┘
```

Both ingestion paths reuse the same transactional `ingestProviderUpdate` service, which locks the `provider_matches` row (`SELECT ... FOR UPDATE`), enforces `(sequence, revision)` ordering, deduplicates webhook deliveries via `webhook_deliveries`, and updates commentary revisions atomically.

## Prerequisites

- **Docker & Docker Compose** (recommended — runs MySQL 8, Provider B mock, migrations/seed, and the Aggregator in one command), **or**
- **Node.js 20+ (LTS)** and **MySQL 8.x** for local execution

## Quick Start (Docker — Recommended)

Start MySQL 8, the Provider B mock server (`4002`), database migrations + seeders, and the Aggregator API (`3000`) together:

```bash
docker compose up --build -d
```

Send Provider A's deterministic webhook events (worked example + score correction):

```bash
docker compose exec aggregator npm run mock:provider-a
```

Run the full automated test suite inside Docker:

```bash
docker compose exec aggregator npm test
```

Stop containers when done:

```bash
docker compose down
```

*(Note: If port `3306` is already occupied on your host machine, set `DB_PORT=3307` in `.env` before running `docker compose up`.)*

## Local Setup (Without Full Docker App Containers)

### 1. Install dependencies

```bash
npm ci
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` if your MySQL host, port, user, or password differs from the defaults:

```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_NAME=match_aggregator
DB_USER=root
DB_PASSWORD=rootpassword
TEST_DB_NAME=match_aggregator_test
PROVIDER_A_WEBHOOK_URL=http://localhost:3000/webhooks/provider-a
PROVIDER_B_BASE_URL=http://localhost:4002
PROVIDER_B_PORT=4002
POLL_INTERVAL_MS=5000
PROVIDER_TIMEOUT_MS=3000
PRIMARY_PROVIDER=provider-a
```

### 3. Start MySQL

**Option 1 — MySQL via Docker only:**

```bash
docker compose up -d mysql
```

**Option 2 — Local MySQL:**
Ensure MySQL 8.x is running locally and create the databases:

```sql
CREATE DATABASE IF NOT EXISTS match_aggregator;
CREATE DATABASE IF NOT EXISTS match_aggregator_test;
```

### 4. Run migrations and seed data

```bash
npm run db:migrate
npm run db:seed
```

This creates the 5 InnoDB tables and seeds the default match `match-1001` mapped to `a-match-1001` (`provider-a`) and `b-match-1001` (`provider-b`).

## Running Locally (Node.js)

Open three terminals in `live-match-data-aggregator/`:

1. **Start Provider B Mock Server** (port `4002`):
   ```bash
   npm run mock:provider-b
   ```

2. **Start the Aggregator Service** (port `3000`):
   ```bash
   npm run dev
   ```
   Or build and run compiled JS:
   ```bash
   npm run build
   npm start
   ```

3. **Run Provider A Mock Webhook Generator**:
   ```bash
   npm run mock:provider-a
   ```
   This deterministically sends the 6-step worked example (ordered delivery, duplicate `deliveryId`, out-of-order commentary, delayed older snapshot, commentary correction) plus a genuine score correction `(4, 2)`.

### Reproducing Provider B Deterministic Scenarios

While `mock:provider-b` is running, you can advance or jump between its 7 deterministic scenarios (`0` = initial, `1` = unchanged, `2` = newer score, `3` = new commentary, `4` = stale snapshot with recent timestamp, `5` = temporary HTTP 503, `6` = recovery):

```bash
curl -X POST http://localhost:4002/mock/advance
# or jump to a specific step (0-6):
curl -X POST http://localhost:4002/mock/scenario/5
```

## API Endpoints & `curl` Examples

### Health Check

```bash
curl http://localhost:3000/health
```

### Provider A Webhook (`POST /webhooks/provider-a`)

```bash
curl -X POST http://localhost:3000/webhooks/provider-a \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "provider-a",
    "deliveryId": "manual-d1",
    "occurredAt": "2026-10-22T14:03:11.000Z",
    "providerMatchId": "a-match-1001",
    "snapshot": {
      "sequence": 42,
      "revision": 1,
      "status": "live",
      "innings": 1,
      "runs": 98,
      "wickets": 2,
      "overs": "12.4"
    },
    "commentary": {
      "ballId": "inn1-12.4",
      "sequence": 42,
      "revision": 1,
      "innings": 1,
      "over": 12,
      "ball": 4,
      "text": "Full and straight, driven to long-on for four."
    }
  }'
```

### 1. List matches

```bash
curl http://localhost:3000/matches
```

### 2. Get match details

```bash
curl http://localhost:3000/matches/match-1001
```

### 3. Get current score

```bash
curl http://localhost:3000/matches/match-1001/score
```

Expected response after running `npm run mock:provider-a`:

```json
{
  "matchId": "match-1001",
  "status": "live",
  "innings": 1,
  "runs": 9,
  "wickets": 1,
  "overs": "1.1",
  "source": "provider-a"
}
```

### 4. Get ball-by-ball commentary

```bash
curl http://localhost:3000/matches/match-1001/commentary
```

Expected response after running `npm run mock:provider-a`:

```json
{
  "matchId": "match-1001",
  "source": "provider-a",
  "items": [
    { "ballId": "b1", "sequence": 1, "revision": 1, "innings": 1, "over": 0, "ball": 4, "text": "four" },
    { "ballId": "b2", "sequence": 2, "revision": 2, "innings": 1, "over": 0, "ball": 5, "text": "out, review stays out" },
    { "ballId": "b3", "sequence": 3, "revision": 1, "innings": 1, "over": 1, "ball": 0, "text": "four through covers" },
    { "ballId": "b4", "sequence": 4, "revision": 1, "innings": 1, "over": 1, "ball": 1, "text": "two runs to mid-wicket" }
  ]
}
```

## Running Tests & Build

Ensure MySQL is running and `.env` has valid `DB_*` and `TEST_DB_NAME` credentials, then run:

```bash
npm test
npm run build
```

The Jest + Supertest integration suite runs against `TEST_DB_NAME` in MySQL and covers:

- `tests/pushIngestion.test.ts`: ordered ingestion, duplicate `deliveryId`, out-of-order/older snapshot with late ball ordering, commentary correction & lower-revision ignoring, score correction `(4,2)`, concurrent updates, transaction rollback + retry, and 400/404 validation.
- `tests/pollIngestion.test.ts`: repeated identical polls, stale polls with newer timestamps, temporary `503` error recovery, and `PRIMARY_PROVIDER` precedence.
- `tests/persistence.test.ts`: application restart against the same MySQL database preserving score, status, commentary, and `deliveryId` idempotency.

## Key Design Decisions & Assumptions

For the full architecture write-up (database choice, concurrency, idempotency, failure recovery, caching, bottlenecks, and scaling), see [DESIGN.md](./DESIGN.md). Summary:

- **MySQL 8 (InnoDB) + Row Locking:** Both push and poll paths share `ingestProviderUpdate` inside a `READ_COMMITTED` transaction that locks the `provider_matches` row (`SELECT ... FOR UPDATE`), serializing concurrent updates even before any score/commentary rows exist.
- **Durable Webhook Idempotency:** `webhook_deliveries` (`UNIQUE(provider, delivery_id)`) is written in the same transaction as snapshot and commentary updates, preventing partial state or duplicate replay across retries and restarts.
- **Strict `(sequence, revision)` Ordering:** Snapshots compare `(sequence, revision)` lexicographically via `BigInt`; timestamps never decide winners. Older snapshots are ignored while late commentary items are still inserted and returned sorted by `sequence ASC`.
- **Configurable Provider Precedence:** Provider A and B states are stored independently; client APIs serve `PRIMARY_PROVIDER` (`provider-a` by default) when it has a score, falling back to the secondary provider only if the primary has never supplied a score.
- **Assumptions & Limitations:**
  - Initial match status before any score snapshot arrives is `scheduled`, with score fields returned as `null`.
  - Webhook payloads from Provider A must include at least one of `snapshot` or `commentary`.
  - Automatic failover when the primary provider errors after having supplied data is not implemented (last good stored state continues to be served).
  - Single-process polling is assumed; running multiple aggregator instances would require distributed coordination for the poller.
