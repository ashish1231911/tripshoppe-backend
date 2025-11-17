"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.changeColumn("email_logs", "type", {
      type: Sequelize.STRING(255),
      allowNull: false,
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.changeColumn("email_logs", "type", {
      type: Sequelize.STRING(50),
      allowNull: false,
    });
  },
};
