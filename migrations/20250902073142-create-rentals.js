'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('rentals', {
      re_id: {
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true,
      },
      re_ci_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      re_ve_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      re_min_hours: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      re_price_per_hour: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      re_price_per_day: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      re_extra_hour: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      re_driver_lang: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      re_status: {
        type: Sequelize.TINYINT,
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      re_currency: {
        type: Sequelize.STRING(255),
        defaultValue: 'USD',
      },
      re_cancellation_policy_id: {
        type: Sequelize.BIGINT,
        defaultValue: 0,
      },
      re_waiting_policy_id: {
        type: Sequelize.BIGINT,
        defaultValue: 0,
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('rentals');
  },
};
