import axios from 'axios';
import { AppConfig } from '../config/env';
import { DbModels } from '../models';
import { ingestProviderUpdate } from './ingestion.service';
import {
  validateProviderBCommentaryResponse,
  validateProviderBScoreResponse,
} from '../validators/providerB.validator';

export class PollingWorker {
  private timer: NodeJS.Timeout | null = null;
  private isRunning = false;
  private isPolling = false;

  constructor(
    private readonly models: DbModels,
    private readonly config: AppConfig
  ) {}

  public start(): void {
    if (this.isRunning) {
      return;
    }
    this.isRunning = true;
    void this.runCycle();
  }

  public stop(): void {
    this.isRunning = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  public async pollOnce(): Promise<void> {
    if (this.isPolling) {
      return;
    }
    this.isPolling = true;
    try {
      const providerMatches = await this.models.ProviderMatch.findAll({
        where: { provider: 'provider-b' },
      });

      for (const pm of providerMatches) {
        await this.pollMatchScore(pm.providerMatchId);
        await this.pollMatchCommentary(pm.providerMatchId);
      }
    } finally {
      this.isPolling = false;
    }
  }

  private async runCycle(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    try {
      await this.pollOnce();
    } catch (err) {
      console.error('[poller] Unexpected cycle error:', err instanceof Error ? err.message : err);
    }

    if (this.isRunning) {
      this.timer = setTimeout(() => {
        void this.runCycle();
      }, this.config.pollIntervalMs);
    }
  }

  private async pollMatchScore(providerMatchId: string): Promise<void> {
    const url = `${this.config.providerBBaseUrl}/provider/matches/${encodeURIComponent(providerMatchId)}/score`;
    try {
      const response = await axios.get(url, { timeout: this.config.providerTimeoutMs });
      const validated = validateProviderBScoreResponse(response.data);

      await ingestProviderUpdate(this.models, {
        provider: 'provider-b',
        providerMatchId: validated.providerMatchId,
        snapshot: {
          sequence: validated.snapshot.sequence,
          revision: validated.snapshot.revision,
          status: validated.snapshot.status,
          innings: validated.snapshot.innings,
          runs: validated.snapshot.runs,
          wickets: validated.snapshot.wickets,
          overs: validated.snapshot.overs,
          providerTimestamp: new Date(validated.snapshot.asOf),
        },
      });
    } catch (err) {
      console.error(
        `[poller] Score poll failed for ${providerMatchId}:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  private async pollMatchCommentary(providerMatchId: string): Promise<void> {
    const url = `${this.config.providerBBaseUrl}/provider/matches/${encodeURIComponent(providerMatchId)}/commentary`;
    try {
      const response = await axios.get(url, { timeout: this.config.providerTimeoutMs });
      const validated = validateProviderBCommentaryResponse(response.data);

      if (validated.items.length === 0) {
        return;
      }

      await ingestProviderUpdate(this.models, {
        provider: 'provider-b',
        providerMatchId: validated.providerMatchId,
        commentaryItems: validated.items.map((item) => ({
          ballId: item.ballId,
          sequence: item.sequence,
          revision: item.revision,
          innings: item.innings,
          over: item.over,
          ball: item.ball,
          text: item.text,
          occurredAt: new Date(item.occurredAt),
        })),
      });
    } catch (err) {
      console.error(
        `[poller] Commentary poll failed for ${providerMatchId}:`,
        err instanceof Error ? err.message : err
      );
    }
  }
}
