'use strict';
/** @type {import('sequelize-cli').Migration} */

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('user_commissions', {
      id: {
        type: Sequelize.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },

      agent_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: "users", key: "user_id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },

      service: {
        type: Sequelize.ENUM(
          'transfer',
          'rental',
          'esim',
          'ferry',
          'hotel',
          'flight'
        ),
        allowNull: false,
      },

      commission_type: {
        type: Sequelize.ENUM('operose', 'parent', 'own'),
        allowNull: false,
      },

      commission_value: {
        type: Sequelize.BIGINT,
        allowNull: false,
      },

      commission_value_type: {
        type: Sequelize.ENUM('fixed', 'percentage'),
        allowNull: false,
      },

      status: {
        type: Sequelize.TINYINT(1),
        allowNull: false,
        defaultValue: 1,
      },

      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },

      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal(
          'CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'
        ),
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('user_commissions');
  },
};
