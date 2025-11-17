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

    await queryInterface.sequelize.query(
      `
       UPDATE bookings 
      SET bo_payment_type = 'wallet' 
      WHERE bo_payment_type = 'cash';
      `
    );

    await queryInterface.changeColumn('bookings', 'bo_payment_type', {
      type: Sequelize.ENUM('wallet', 'online'),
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

    await queryInterface.sequelize.query(`
      UPDATE bookings 
      SET bo_payment_type = 'cash' 
      WHERE bo_payment_type = 'wallet';
    `);
    // revert ENUM to previous values if needed
    await queryInterface.changeColumn('bookings', 'bo_payment_type', {
      type: Sequelize.ENUM('cash', 'online'),
      allowNull: true,
    });
  }
};
