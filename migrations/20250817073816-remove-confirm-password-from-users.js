'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Remove the column
    await queryInterface.removeColumn('users', 'user_confirm_password');
  },

  async down(queryInterface, Sequelize) {
    // Re-add the column if migration is reverted
    await queryInterface.addColumn('users', 'user_confirm_password', {
      type: Sequelize.STRING,
      allowNull: true, // or false if you had it NOT NULL before
    });
  },
};
