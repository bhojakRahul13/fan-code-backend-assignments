import { Transaction, UniqueConstraintError } from 'sequelize';
import { DbModels } from '../models';
import { ProviderName } from '../config/env';
import {
  CommentaryItemInput,
  ScoreSnapshotInput,
  SequenceValue,
} from '../types/provider';
import { NotFoundError } from '../utils/errors';

export interface IngestInput {
  provider: ProviderName;
  providerMatchId: string;
  deliveryId?: string;
  snapshot?: ScoreSnapshotInput;
  commentaryItems?: CommentaryItemInput[];
}

export interface IngestResult {
  status: 'processed' | 'duplicate';
  snapshotApplied: boolean;
  commentaryApplied: number;
}

export function toBigIntSequence(value: SequenceValue): bigint {
  return typeof value === 'bigint' ? value : BigInt(String(value));
}

export function isSnapshotNewer(
  incomingSequence: SequenceValue,
  incomingRevision: number,
  existingSequence: SequenceValue,
  existingRevision: number
): boolean {
  const incSeq = toBigIntSequence(incomingSequence);
  const exSeq = toBigIntSequence(existingSequence);

  if (incSeq > exSeq) {
    return true;
  }
  if (incSeq === exSeq && incomingRevision > existingRevision) {
    return true;
  }
  return false;
}

function isDeliveryUniqueError(err: unknown): boolean {
  if (!(err instanceof UniqueConstraintError)) {
    return false;
  }
  const fields = Object.keys(err.fields || {});
  const message = err.message || '';
  return (
    fields.includes('delivery_id') ||
    fields.includes('uq_webhook_deliveries_provider_delivery_id') ||
    message.includes('uq_webhook_deliveries_provider_delivery_id')
  );
}

export async function ingestProviderUpdate(
  models: DbModels,
  input: IngestInput
): Promise<IngestResult> {
  const { sequelize, ProviderMatch, ScoreSnapshot, Commentary, WebhookDelivery } = models;

  try {
    return await sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
      async (transaction) => {
        const providerMatch = await ProviderMatch.findOne({
          where: {
            provider: input.provider,
            providerMatchId: input.providerMatchId,
          },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        if (!providerMatch) {
          throw new NotFoundError(
            `Unknown provider match: ${input.provider}/${input.providerMatchId}`
          );
        }

        if (input.deliveryId) {
          const existingDelivery = await WebhookDelivery.findOne({
            where: {
              provider: input.provider,
              deliveryId: input.deliveryId,
            },
            transaction,
          });

          if (existingDelivery) {
            console.info(
              `[ingestion] Duplicate delivery ignored: provider=${input.provider} deliveryId=${input.deliveryId}`
            );
            return {
              status: 'duplicate',
              snapshotApplied: false,
              commentaryApplied: 0,
            };
          }

          await WebhookDelivery.create(
            {
              provider: input.provider,
              deliveryId: input.deliveryId,
              providerMatchId: providerMatch.id,
              processedAt: new Date(),
            },
            { transaction }
          );
        }

        let snapshotApplied = false;
        if (input.snapshot) {
          const existingSnapshot = await ScoreSnapshot.findOne({
            where: { providerMatchId: providerMatch.id },
            transaction,
          });

          if (!existingSnapshot) {
            await ScoreSnapshot.create(
              {
                providerMatchId: providerMatch.id,
                sequence: String(input.snapshot.sequence),
                revision: input.snapshot.revision,
                status: input.snapshot.status,
                innings: input.snapshot.innings,
                runs: input.snapshot.runs,
                wickets: input.snapshot.wickets,
                overs: input.snapshot.overs,
                providerTimestamp: input.snapshot.providerTimestamp ?? null,
              },
              { transaction }
            );
            snapshotApplied = true;
          } else if (
            isSnapshotNewer(
              input.snapshot.sequence,
              input.snapshot.revision,
              existingSnapshot.sequence,
              existingSnapshot.revision
            )
          ) {
            await existingSnapshot.update(
              {
                sequence: String(input.snapshot.sequence),
                revision: input.snapshot.revision,
                status: input.snapshot.status,
                innings: input.snapshot.innings,
                runs: input.snapshot.runs,
                wickets: input.snapshot.wickets,
                overs: input.snapshot.overs,
                providerTimestamp: input.snapshot.providerTimestamp ?? null,
              },
              { transaction }
            );
            snapshotApplied = true;
          } else {
            console.info(
              `[ingestion] Stale snapshot ignored: provider=${input.provider} incoming=(${input.snapshot.sequence},${input.snapshot.revision}) existing=(${existingSnapshot.sequence},${existingSnapshot.revision})`
            );
          }
        }

        let commentaryApplied = 0;
        if (input.commentaryItems && input.commentaryItems.length > 0) {
          for (const item of input.commentaryItems) {
            const existingBall = await Commentary.findOne({
              where: {
                providerMatchId: providerMatch.id,
                ballId: item.ballId,
              },
              transaction,
            });

            if (!existingBall) {
              await Commentary.create(
                {
                  providerMatchId: providerMatch.id,
                  ballId: item.ballId,
                  sequence: String(item.sequence),
                  revision: item.revision,
                  innings: item.innings,
                  over: item.over,
                  ball: item.ball,
                  text: item.text,
                  occurredAt: item.occurredAt ?? null,
                },
                { transaction }
              );
              commentaryApplied += 1;
            } else if (item.revision > existingBall.revision) {
              await existingBall.update(
                {
                  sequence: String(item.sequence),
                  revision: item.revision,
                  innings: item.innings,
                  over: item.over,
                  ball: item.ball,
                  text: item.text,
                  occurredAt: item.occurredAt ?? null,
                },
                { transaction }
              );
              commentaryApplied += 1;
            }
          }
        }

        return {
          status: 'processed',
          snapshotApplied,
          commentaryApplied,
        };
      }
    );
  } catch (err) {
    if (input.deliveryId && isDeliveryUniqueError(err)) {
      console.info(
        `[ingestion] Concurrent duplicate delivery caught: provider=${input.provider} deliveryId=${input.deliveryId}`
      );
      return {
        status: 'duplicate',
        snapshotApplied: false,
        commentaryApplied: 0,
      };
    }
    throw err;
  }
}
