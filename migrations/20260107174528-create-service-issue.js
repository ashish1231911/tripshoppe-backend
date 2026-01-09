'use strict';
const { DataTypes } = require('sequelize');
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.createTable('support', {
      issue_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      service_type: {
        type: DataTypes.ENUM(
          'flight',
          'hotel',
          'esim',
          'rental',
          'insurance',
          'boats',
          'transfer'
        ),
        allowNull: false
      },
      service_issue_description: {
        type: DataTypes.TEXT,
        allowNull: false
      },
      created_by: {
        type: Sequelize.INTEGER,
        allowNull: true
      },
      created_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        allowNull: false
      },
      updated_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        allowNull: false
      }
    });
  },
  
  async down (queryInterface, Sequelize) {
    await queryInterface.dropTable('support');
  }
};