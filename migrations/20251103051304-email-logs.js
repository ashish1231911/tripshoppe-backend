"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable("email_logs", {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      email_transaction_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true,
        index: true,
      },
      email: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      type: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },
      provider: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },
      status: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },
      details: {
        type: Sequelize.JSON,
        allowNull: false,
      },
      booking_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
        defaultValue: null,
        comment: 'Reference to booking ID for booking-related emails'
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

    // Add index for better query performance
    await queryInterface.addIndex('email_logs', ['booking_id'], {
      name: 'idx_email_logs_booking_id'
    });

    // Add composite index for common queries (booking_id + type)
    await queryInterface.addIndex('email_logs', ['booking_id', 'type'], {
      name: 'idx_email_logs_booking_type'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable("email_logs");

       await queryInterface.removeIndex('email_logs', 'idx_email_logs_booking_type');
      await queryInterface.removeIndex('email_logs', 'idx_email_logs_booking_id');
  },
};