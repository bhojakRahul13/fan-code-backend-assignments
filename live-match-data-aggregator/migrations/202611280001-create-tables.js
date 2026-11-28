'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'matches',
      {
        id: {
          type: Sequelize.STRING(64),
          primaryKey: true,
          allowNull: false,
        },
        name: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        created_at: {
          type: Sequelize.DATE(3),
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)'),
        },
        updated_at: {
          type: Sequelize.DATE(3),
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)'),
        },
      },
      {
        engine: 'InnoDB',
        charset: 'utf8mb4',
        collate: 'utf8mb4_unicode_ci',
      }
    );

    await queryInterface.createTable(
      'provider_matches',
      {
        id: {
          type: Sequelize.INTEGER.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
          allowNull: false,
        },
        match_id: {
          type: Sequelize.STRING(64),
          allowNull: false,
          references: {
            model: 'matches',
            key: 'id',
          },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        provider: {
          type: Sequelize.STRING(64),
          allowNull: false,
        },
        provider_match_id: {
          type: 'VARCHAR(128) COLLATE utf8mb4_bin',
          allowNull: false,
        },
        created_at: {
          type: Sequelize.DATE(3),
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)'),
        },
        updated_at: {
          type: Sequelize.DATE(3),
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)'),
        },
      },
      {
        engine: 'InnoDB',
        charset: 'utf8mb4',
        collate: 'utf8mb4_unicode_ci',
      }
    );

    await queryInterface.addConstraint('provider_matches', {
      fields: ['provider', 'provider_match_id'],
      type: 'unique',
      name: 'uq_provider_matches_provider_provider_match_id',
    });

    await queryInterface.addConstraint('provider_matches', {
      fields: ['match_id', 'provider'],
      type: 'unique',
      name: 'uq_provider_matches_match_id_provider',
    });

    await queryInterface.createTable(
      'score_snapshots',
      {
        id: {
          type: Sequelize.INTEGER.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
          allowNull: false,
        },
        provider_match_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          unique: true,
          references: {
            model: 'provider_matches',
            key: 'id',
          },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        sequence: {
          type: Sequelize.BIGINT,
          allowNull: false,
        },
        revision: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        status: {
          type: Sequelize.ENUM('scheduled', 'live', 'innings_break', 'completed', 'abandoned'),
          allowNull: false,
        },
        innings: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        runs: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        wickets: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        overs: {
          type: Sequelize.STRING(32),
          allowNull: false,
        },
        provider_timestamp: {
          type: Sequelize.DATE(3),
          allowNull: true,
        },
        created_at: {
          type: Sequelize.DATE(3),
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)'),
        },
        updated_at: {
          type: Sequelize.DATE(3),
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)'),
        },
      },
      {
        engine: 'InnoDB',
        charset: 'utf8mb4',
        collate: 'utf8mb4_unicode_ci',
      }
    );

    await queryInterface.createTable(
      'commentary',
      {
        id: {
          type: Sequelize.INTEGER.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
          allowNull: false,
        },
        provider_match_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          references: {
            model: 'provider_matches',
            key: 'id',
          },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        ball_id: {
          type: 'VARCHAR(128) COLLATE utf8mb4_bin',
          allowNull: false,
        },
        sequence: {
          type: Sequelize.BIGINT,
          allowNull: false,
        },
        revision: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        innings: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        over: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        ball: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        text: {
          type: Sequelize.TEXT,
          allowNull: false,
        },
        occurred_at: {
          type: Sequelize.DATE(3),
          allowNull: true,
        },
        created_at: {
          type: Sequelize.DATE(3),
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)'),
        },
        updated_at: {
          type: Sequelize.DATE(3),
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)'),
        },
      },
      {
        engine: 'InnoDB',
        charset: 'utf8mb4',
        collate: 'utf8mb4_unicode_ci',
      }
    );

    await queryInterface.addConstraint('commentary', {
      fields: ['provider_match_id', 'ball_id'],
      type: 'unique',
      name: 'uq_commentary_provider_match_id_ball_id',
    });

    await queryInterface.addIndex('commentary', ['provider_match_id', 'sequence'], {
      name: 'idx_commentary_provider_match_id_sequence',
    });

    await queryInterface.createTable(
      'webhook_deliveries',
      {
        id: {
          type: Sequelize.INTEGER.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
          allowNull: false,
        },
        provider: {
          type: Sequelize.STRING(64),
          allowNull: false,
        },
        delivery_id: {
          type: 'VARCHAR(128) COLLATE utf8mb4_bin',
          allowNull: false,
        },
        provider_match_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          references: {
            model: 'provider_matches',
            key: 'id',
          },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        processed_at: {
          type: Sequelize.DATE(3),
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)'),
        },
      },
      {
        engine: 'InnoDB',
        charset: 'utf8mb4',
        collate: 'utf8mb4_unicode_ci',
      }
    );

    await queryInterface.addConstraint('webhook_deliveries', {
      fields: ['provider', 'delivery_id'],
      type: 'unique',
      name: 'uq_webhook_deliveries_provider_delivery_id',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('webhook_deliveries');
    await queryInterface.dropTable('commentary');
    await queryInterface.dropTable('score_snapshots');
    await queryInterface.dropTable('provider_matches');
    await queryInterface.dropTable('matches');
  },
};
