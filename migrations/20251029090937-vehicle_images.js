'use strict';

const { DataTypes } = require('sequelize');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    /**
     * Add altering commands here.
     *
     * Example:
     * await queryInterface.createTable('users', { id: Sequelize.INTEGER });
     */
    await queryInterface.createTable("vehicle_images",{
      ve_im_id: {
        type: DataTypes.BIGINT,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      im_ve_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
        default : ''
      },
      ve_im_url: {
        type: DataTypes.STRING,
        allowNull: false,
        default: "",
      }
  
    })
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
    */
    await queryInterface.dropTable('vehicle_images');
  }
};
