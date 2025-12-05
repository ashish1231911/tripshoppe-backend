'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('user_commissions', 'service', {
      type: Sequelize.ENUM(
        'transfer',
        'rental',
        'esim',
        'ferry',
        'hotel',
        'flights',
        'insurance'
      ),
      allowNull: false,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('user_commissions', 'service', {
      type: Sequelize.ENUM(
        'transfer',
        'rental',
        'esim',
        'ferry',
        'hotel',
        'flight'
      ),
      allowNull: false,
    });
  },
};