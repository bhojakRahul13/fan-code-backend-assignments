import { DataTypes, Model, Optional, Sequelize } from 'sequelize';

export interface CommentaryAttributes {
  id: number;
  providerMatchId: number;
  ballId: string;
  sequence: string | number;
  revision: number;
  innings: number;
  over: number;
  ball: number;
  text: string;
  occurredAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type CommentaryCreationAttributes = Optional<
  CommentaryAttributes,
  'id' | 'occurredAt' | 'createdAt' | 'updatedAt'
>;

export class Commentary
  extends Model<CommentaryAttributes, CommentaryCreationAttributes>
  implements CommentaryAttributes
{
  declare id: number;
  declare providerMatchId: number;
  declare ballId: string;
  declare sequence: string | number;
  declare revision: number;
  declare innings: number;
  declare over: number;
  declare ball: number;
  declare text: string;
  declare occurredAt: Date | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

export function initCommentaryModel(sequelize: Sequelize): typeof Commentary {
  Commentary.init(
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      providerMatchId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: 'provider_match_id',
      },
      ballId: {
        type: DataTypes.STRING(128),
        allowNull: false,
        field: 'ball_id',
      },
      sequence: {
        type: DataTypes.BIGINT,
        allowNull: false,
      },
      revision: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      innings: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      over: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      ball: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      text: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      occurredAt: {
        type: DataTypes.DATE(3),
        allowNull: true,
        field: 'occurred_at',
      },
    },
    {
      sequelize,
      tableName: 'commentary',
      underscored: true,
      timestamps: true,
    }
  );
  return Commentary;
}
