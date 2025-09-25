"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Drop the unwanted column
    await queryInterface.removeColumn("users", "user_currency");
  },

  async down(queryInterface, Sequelize) {
    // Add it back in case of rollback
    await queryInterface.addColumn("users", "user_currency", {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: "INR",
    });
  },
};
