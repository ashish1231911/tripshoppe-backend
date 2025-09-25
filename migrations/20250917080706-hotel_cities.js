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
    await queryInterface.createTable('hotel_cities',{
      id:{
        type:Sequelize.BIGINT,
        autoIncrement:true,
        primaryKey:true,
        allowNull:false
      },
      name:{
        type:Sequelize.STRING(255),
        allowNull:false,
      },
      rezlive_city_code:{
        type:Sequelize.STRING(100),
        allowNull:true,
      },
      country_code:{
        type:Sequelize.STRING(10),
        allowNull:true
      },
      createdAt:{
        type:Sequelize.DATE,
        defaultValue:Sequelize.NOW,
      },
      updatedAt:{
        type:Sequelize.DATE,
       defaultValue:Sequelize.NOW,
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
    await queryInterface.dropTable('hotel_cities')
  }
};
