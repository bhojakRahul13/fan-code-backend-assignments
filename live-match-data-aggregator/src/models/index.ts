import { Sequelize } from 'sequelize';
import { initMatchModel, Match } from './Match';
import { initProviderMatchModel, ProviderMatch } from './ProviderMatch';
import { initScoreSnapshotModel, ScoreSnapshot } from './ScoreSnapshot';
import { initCommentaryModel, Commentary } from './Commentary';
import { initWebhookDeliveryModel, WebhookDelivery } from './WebhookDelivery';

export interface DbModels {
  sequelize: Sequelize;
  Match: typeof Match;
  ProviderMatch: typeof ProviderMatch;
  ScoreSnapshot: typeof ScoreSnapshot;
  Commentary: typeof Commentary;
  WebhookDelivery: typeof WebhookDelivery;
}

export function initModels(sequelize: Sequelize): DbModels {
  initMatchModel(sequelize);
  initProviderMatchModel(sequelize);
  initScoreSnapshotModel(sequelize);
  initCommentaryModel(sequelize);
  initWebhookDeliveryModel(sequelize);

  Match.hasMany(ProviderMatch, { foreignKey: 'matchId', as: 'providerMatches' });
  ProviderMatch.belongsTo(Match, { foreignKey: 'matchId', as: 'match' });

  ProviderMatch.hasOne(ScoreSnapshot, { foreignKey: 'providerMatchId', as: 'scoreSnapshot' });
  ScoreSnapshot.belongsTo(ProviderMatch, { foreignKey: 'providerMatchId', as: 'providerMatch' });

  ProviderMatch.hasMany(Commentary, { foreignKey: 'providerMatchId', as: 'commentaries' });
  Commentary.belongsTo(ProviderMatch, { foreignKey: 'providerMatchId', as: 'providerMatch' });

  ProviderMatch.hasMany(WebhookDelivery, { foreignKey: 'providerMatchId', as: 'webhookDeliveries' });
  WebhookDelivery.belongsTo(ProviderMatch, { foreignKey: 'providerMatchId', as: 'providerMatch' });

  return {
    sequelize,
    Match,
    ProviderMatch,
    ScoreSnapshot,
    Commentary,
    WebhookDelivery,
  };
}

export { Match, ProviderMatch, ScoreSnapshot, Commentary, WebhookDelivery };
