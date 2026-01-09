'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    
    await queryInterface.createTable('reports', {
      report_id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      report_name: {
        type: Sequelize.STRING,
        allowNull: false
      },
      report_type: {
        type: Sequelize.ENUM('yearly', 'monthly', 'custom'),
        defaultValue: 'yearly',
        allowNull: false
      },
      services_filter: {
        type: Sequelize.JSON,
        allowNull: true
      },
      total_bookings: {
        type: Sequelize.INTEGER,
        defaultValue: 0,
        allowNull: false
      },
      total_spend: {
        type: Sequelize.DECIMAL(10, 2),
        defaultValue: 0,
        allowNull: false
      },
      currency: {
        type: Sequelize.STRING(3),
        defaultValue: 'INR',
        allowNull: false
      },
      summary_data: {
        type: Sequelize.JSON,
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('draft', 'generated', 'scheduled'),
        defaultValue: 'generated',
        allowNull: false
      },
      file_path: {
        type: Sequelize.STRING,
        allowNull: true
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
    await queryInterface.dropTable('reports');
  }  
};