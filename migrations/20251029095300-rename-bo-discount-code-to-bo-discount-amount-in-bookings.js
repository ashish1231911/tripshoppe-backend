'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    /**
     * Add altering commands here.
     *
     * Example:
     * await queryInterface.createTable('users', { id: Sequelize.INTEGER });
     */
    await queryInterface.renameColumn('bookings', 'bo_discount_code', 'bo_discount_amount');
    
    await queryInterface.changeColumn('bookings', 'bo_discount_amount', {
      type: Sequelize.FLOAT,
      allowNull: true,
    });
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
    await queryInterface.changeColumn('bookings', 'bo_discount_amount', {
      type: Sequelize.STRING,
      allowNull: true,
    });
    
    await queryInterface.renameColumn('bookings', 'bo_discount_amount', 'bo_discount_code');
  }
};