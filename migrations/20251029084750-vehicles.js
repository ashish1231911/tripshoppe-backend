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
      await queryInterface.createTable("vehicles", {
      ve_id: {
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true,
      },
      ve_class: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue : ''
      },
      ve_max_capacity: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue:'',
      },
      ve_luggage_capacity: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue : ''
      },
      ve_tags: {
        type: Sequelize.JSON,
        allowNull: false,
      },
      ve_status: {
        type: Sequelize.TINYINT,
        allowNull: false,
        defaultValue:1,
        comment : '0 deactive 1 active'
      },
      ve_nick_name:{
        type:Sequelize.STRING,
        allowNull:true
      },

      ve_similar_types:{
        type : Sequelize.STRING,
        allowNull:true
      },
      ve_premium:{
         type :Sequelize.BOOLEAN,
          allowNull:true
      
      },

      vehicle_img:{
           type:Sequelize.STRING,
        allowNull:true
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('NOW'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('NOW'),
      },
    });
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
    await queryInterface.dropTable('vehicles')
  }
};
