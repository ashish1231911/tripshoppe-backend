"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("esim_booking", {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      bo_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
      },
      plan_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
      },
      product_name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      data_allowed: {
        type: Sequelize.BIGINT,
        allowNull: false,
      },
      supported_sim_type: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      iscc_code: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      work_order_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      expiry_date: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      activated_date: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      status: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      data_usage_remaining: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      activation_code: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal(
          "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
        ),
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("esim_booking");
  },
};
