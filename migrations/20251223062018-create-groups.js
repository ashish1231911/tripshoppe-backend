'use strict';
const { DataTypes } = require('sequelize');
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
     await queryInterface.createTable("groups",{
      group_id:{
        type:DataTypes.INTEGER,
        allowNull:false,
        primaryKey:true,
        autoIncrement:true
      },
      group_name:{
        type:DataTypes.STRING(255),
        allowNull:false
      },
      group_type:{
        type:DataTypes.ENUM('default','custom'),
        allowNull:false,
        defaultValue:'custom'
      },
      policies:{
        type:DataTypes.JSON,
        allowNull:true,
        comment: 'Store all policies as JSON'
      },
      created_by: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      created_at: {
        type: DataTypes.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        allowNull: false
      },
      updated_at:{
        type:DataTypes.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        allowNull: false
      }
    }); 
  },
  async down (queryInterface, Sequelize) {
    
    await queryInterface.dropTable("groups");
  }
};