'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();

    await queryInterface.sequelize.query(
      `INSERT IGNORE INTO matches (id, name, created_at, updated_at)
       VALUES (:id, :name, :now, :now)`,
      {
        replacements: {
          id: 'match-1001',
          name: 'India vs Australia - Match 1001',
          now,
        },
      }
    );

    await queryInterface.sequelize.query(
      `INSERT IGNORE INTO provider_matches (match_id, provider, provider_match_id, created_at, updated_at)
       VALUES
         ('match-1001', 'provider-a', 'a-match-1001', :now, :now),
         ('match-1001', 'provider-b', 'b-match-1001', :now, :now)`,
      {
        replacements: { now },
      }
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('provider_matches', { match_id: 'match-1001' });
    await queryInterface.bulkDelete('matches', { id: 'match-1001' });
  },
};
