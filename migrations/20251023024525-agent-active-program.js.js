'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
   await queryInterface.createTable("agent_active_program", {
      id: {
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      user_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
      },
      program_name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      activation_date: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      expire_date: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      reimburse_percentage: {
        type: Sequelize.FLOAT,
        allowNull: false,
      },
      no_show_allowed: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      free_rides: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      status: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
    });
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
    await queryInterface.dropTable("agent_active_program");
  }
};
