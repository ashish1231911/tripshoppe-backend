'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    /**
     * Add altering commands here.
     *
     * Example:
     * await queryInterface.createTable('users', { id: Sequelize.INTEGER });
     */
    await queryInterface.createTable("localities",{
      id:{
        type:Sequelize.BIGINT,
        primaryKey:true,
        autoIncrement:true,
        allowNull:false
      },
      city_id:{
        type:Sequelize.BIGINT,
        allowNull:false,
        references:{
          model:"hotel_cities",
          key:"id"
        },
        onUpdate:"CASCADE",
        onDelete:"CASCADE"
      },
      name:{
        type:Sequelize.STRING(255),
        allowNull:false
      },
      lat:{
        type:Sequelize.DECIMAL(10,6),
        allowNull:true
      },
      lon:{
        type:Sequelize.DECIMAL(10,6),
        allowNull:true
      },
      status:{
        type:Sequelize.BOOLEAN,
        defaultValue:true
      },
      tags:{
        type:Sequelize.JSON,
        allowNull:true
      },
       createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },

      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },

    })
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
    await queryInterface.dropTable("localities");
  }
};
