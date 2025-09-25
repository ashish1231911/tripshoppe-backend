'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('quotes', {
      qu_id: {
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true,
      },
      qu_quotation_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      qu_user_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
      },
      qu_request_body: {
        type: Sequelize.TEXT('long'),
        allowNull: false,
      },
      qu_booking_type: {
        type: Sequelize.ENUM('transfer', 'rental'),
        allowNull: false,
      },
      qu_journey_type: {
        type: Sequelize.ENUM('oneway', 'return'),
        allowNull: false,
      },
      qu_quote_data: {
        type: Sequelize.TEXT('long'),
        allowNull: false,
      },
      qu_status: {
        type: Sequelize.TINYINT,
        defaultValue: 0, // 0 = booking-pending, 1 = done
      },
      createdAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('quotes');
  },
};
