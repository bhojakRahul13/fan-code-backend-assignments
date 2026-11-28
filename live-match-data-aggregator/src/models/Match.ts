import { DataTypes, Model, Optional, Sequelize } from 'sequelize';

export interface MatchAttributes {
  id: string;
  name: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type MatchCreationAttributes = Optional<MatchAttributes, 'createdAt' | 'updatedAt'>;

export class Match extends Model<MatchAttributes, MatchCreationAttributes> implements MatchAttributes {
  declare id: string;
  declare name: string;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

export function initMatchModel(sequelize: Sequelize): typeof Match {
  Match.init(
    {
      id: {
        type: DataTypes.STRING(64),
        primaryKey: true,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
    },
    {
      sequelize,
      tableName: 'matches',
      underscored: true,
      timestamps: true,
    }
  );
  return Match;
}
