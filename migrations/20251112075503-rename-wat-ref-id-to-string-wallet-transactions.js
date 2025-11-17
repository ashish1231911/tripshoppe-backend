'use strict';
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('wallet_transactions', 'wat_ref_id', {
      type: Sequelize.STRING(255),
      allowNull: true,
      defaultValue: 0.0,
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('wallet_transactions', 'wat_ref_id', {
      type: Sequelize.FLOAT,
      allowNull: false,
      defaultValue: 0.0,
    });
  },
};