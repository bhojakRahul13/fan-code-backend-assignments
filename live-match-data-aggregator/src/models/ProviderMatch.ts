import { DataTypes, Model, Optional, Sequelize } from 'sequelize';

export interface ProviderMatchAttributes {
  id: number;
  matchId: string;
  provider: string;
  providerMatchId: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ProviderMatchCreationAttributes = Optional<
  ProviderMatchAttributes,
  'id' | 'createdAt' | 'updatedAt'
>;

export class ProviderMatch
  extends Model<ProviderMatchAttributes, ProviderMatchCreationAttributes>
  implements ProviderMatchAttributes
{
  declare id: number;
  declare matchId: string;
  declare provider: string;
  declare providerMatchId: string;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

export function initProviderMatchModel(sequelize: Sequelize): typeof ProviderMatch {
  ProviderMatch.init(
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      matchId: {
        type: DataTypes.STRING(64),
        allowNull: false,
        field: 'match_id',
      },
      provider: {
        type: DataTypes.STRING(64),
        allowNull: false,
      },
      providerMatchId: {
        type: DataTypes.STRING(128),
        allowNull: false,
        field: 'provider_match_id',
      },
    },
    {
      sequelize,
      tableName: 'provider_matches',
      underscored: true,
      timestamps: true,
    }
  );
  return ProviderMatch;
}
