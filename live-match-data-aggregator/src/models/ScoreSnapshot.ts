import { DataTypes, Model, Optional, Sequelize } from 'sequelize';
import { MatchStatus } from '../types/provider';

export interface ScoreSnapshotAttributes {
  id: number;
  providerMatchId: number;
  sequence: string | number;
  revision: number;
  status: MatchStatus;
  innings: number;
  runs: number;
  wickets: number;
  overs: string;
  providerTimestamp: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ScoreSnapshotCreationAttributes = Optional<
  ScoreSnapshotAttributes,
  'id' | 'providerTimestamp' | 'createdAt' | 'updatedAt'
>;

export class ScoreSnapshot
  extends Model<ScoreSnapshotAttributes, ScoreSnapshotCreationAttributes>
  implements ScoreSnapshotAttributes
{
  declare id: number;
  declare providerMatchId: number;
  declare sequence: string | number;
  declare revision: number;
  declare status: MatchStatus;
  declare innings: number;
  declare runs: number;
  declare wickets: number;
  declare overs: string;
  declare providerTimestamp: Date | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

export function initScoreSnapshotModel(sequelize: Sequelize): typeof ScoreSnapshot {
  ScoreSnapshot.init(
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      providerMatchId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        unique: true,
        field: 'provider_match_id',
      },
      sequence: {
        type: DataTypes.BIGINT,
        allowNull: false,
      },
      revision: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('scheduled', 'live', 'innings_break', 'completed', 'abandoned'),
        allowNull: false,
      },
      innings: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      runs: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      wickets: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      overs: {
        type: DataTypes.STRING(32),
        allowNull: false,
      },
      providerTimestamp: {
        type: DataTypes.DATE(3),
        allowNull: true,
        field: 'provider_timestamp',
      },
    },
    {
      sequelize,
      tableName: 'score_snapshots',
      underscored: true,
      timestamps: true,
    }
  );
  return ScoreSnapshot;
}
