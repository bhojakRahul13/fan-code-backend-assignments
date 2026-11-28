import { DataTypes, Model, Optional, Sequelize } from 'sequelize';

export interface WebhookDeliveryAttributes {
  id: number;
  provider: string;
  deliveryId: string;
  providerMatchId: number;
  processedAt: Date;
}

export type WebhookDeliveryCreationAttributes = Optional<WebhookDeliveryAttributes, 'id'>;

export class WebhookDelivery
  extends Model<WebhookDeliveryAttributes, WebhookDeliveryCreationAttributes>
  implements WebhookDeliveryAttributes
{
  declare id: number;
  declare provider: string;
  declare deliveryId: string;
  declare providerMatchId: number;
  declare processedAt: Date;
}

export function initWebhookDeliveryModel(sequelize: Sequelize): typeof WebhookDelivery {
  WebhookDelivery.init(
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      provider: {
        type: DataTypes.STRING(64),
        allowNull: false,
      },
      deliveryId: {
        type: DataTypes.STRING(128),
        allowNull: false,
        field: 'delivery_id',
      },
      providerMatchId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: 'provider_match_id',
      },
      processedAt: {
        type: DataTypes.DATE(3),
        allowNull: false,
        field: 'processed_at',
      },
    },
    {
      sequelize,
      tableName: 'webhook_deliveries',
      underscored: true,
      timestamps: false,
    }
  );
  return WebhookDelivery;
}
