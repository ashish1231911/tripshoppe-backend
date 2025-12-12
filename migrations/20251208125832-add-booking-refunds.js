'use strict';

const { DataTypes } = require('sequelize');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {

    await queryInterface.createTable("booking_refunds",{
      id:{
        type:DataTypes.BIGINT,
        allowNull:false,
        primaryKey:true,
        autoIncrement:true
      },
      bo_id:{
        type:DataTypes.BIGINT,
        allowNull:false
      },
      bo_booking_id:{
        type:DataTypes.TEXT,
        allowNull:false
      },
      amount:{
        type:DataTypes.FLOAT,
        allowNull:false
      },

      currency:{
        type:DataTypes.TEXT,
        allowNull:false,
        defaultValue : "USD"
      },

      // ✅ FIXED STATUS
      status : {
        type : DataTypes.TINYINT,   // explicitly tinyint
        allowNull : false,
        defaultValue : 0,
        comment : "0 unpaid 1 paid"
      },

      createdAt: {
        type: DataTypes.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        allowNull:false
      },

      updatedAt: {
        type: DataTypes.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
        allowNull:false
      },
    })

  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("booking_refunds");
  }
};
