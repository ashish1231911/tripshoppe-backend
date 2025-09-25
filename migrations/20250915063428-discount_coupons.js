'use strict';

const { DataTypes, BOOLEAN } = require('sequelize');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    /**
     * Add altering commands here.
     *
     * Example:
     * await queryInterface.createTable('users', { id: Sequelize.INTEGER });
     */

    await queryInterface.createTable("discount_coupons",{
      co_id : {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
      },
      co_code : {
        type: DataTypes.STRING,
        allowNull: false
      },
      co_amount : {
        type: DataTypes.FLOAT,
        allowNull:false,
        defaultValue:0
      },
      co_amount_type :{
        type: DataTypes.BOOLEAN,
        comment : "0 flat 1 for percentage",
        allowNull: false,
        defaultValue:false
      },
      co_use_type : {
        type: DataTypes.BOOLEAN,
        comment: "0 single 1 multiple use",
        allowNull: false,
        defaultValue:false
      },
      co_currency :{
        type:DataTypes.STRING,
        allowNull:false,
        defaultValue:"INR"
      }

    })

  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */

    await queryInterface.dropTable("discount_coupons");
  }
};
