'use strict';

const { DataTypes } = require('sequelize');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
  
    await queryInterface.createTable("company",{
      company_id:{
         type:DataTypes.INTEGER,
          allowNull:false,
          primaryKey:true,
          autoIncrement:true
      },
      company_name:{
        type: DataTypes.STRING(255),
        allowNull: false 
      },
      company_website_link:{
        type: DataTypes.STRING(255),
        allowNull: false 
      },
      company_alias:{
        type: DataTypes.STRING(255),
        allowNull: true 
      },
      company_display_currency:{
        type: DataTypes.STRING(10),
        allowNull: true,
        defaultValue: 'USD'
      },
      company_logo_url:{
        type: DataTypes.STRING(500),
        allowNull: true, 
      },
      company_brand_colors:{
        type: DataTypes.JSON,
        allowNull: true, 
        comment: 'Store brand colors as JSON'
      },
      company_current_address:{
        type: DataTypes.TEXT,
        allowNull: false 
      },
      company_phone_number:{
        type: DataTypes.STRING,
        allowNull: true 
      },
      company_email_id:{
        type: DataTypes.STRING(255),
        allowNull: true 
      },
      company_finance_head:{
        type: DataTypes.STRING(255),
        allowNull: true 
      },
      company_identification_number:{
        type: DataTypes.STRING(100),
        allowNull: false 
      },
      company_billing_address:{
        type: DataTypes.TEXT, 
        allowNull: true 
      },
      created_by:{
        type: DataTypes.INTEGER,
        allowNull: true
      },
      created_at:{
        type: DataTypes.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        allowNull: false
      },
      updated_at: {
        type: DataTypes.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        allowNull: false
      }
    })
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.dropTable("company");
  }
};