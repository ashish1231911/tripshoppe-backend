'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('wallet_transactions', 'wat_ref_id', {
      type: Sequelize.FLOAT,
      allowNull: false,
      defaultValue: 0.0,
    });

    await queryInterface.addColumn('wallet_transactions', 'wat_narration', {
      type: Sequelize.STRING,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('wallet_transactions', 'wat_ref_id');
    await queryInterface.removeColumn('wallet_transactions', 'wat_narration');
  },
};
