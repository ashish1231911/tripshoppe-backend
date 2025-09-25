"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("users", "user_currency", {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: "INR",
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("users", "user_currency");
  },
};
