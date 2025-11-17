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
    await queryInterface.createTable('wallets',{
      wa_id:{
        type:Sequelize.BIGINT,
        autoIncrement:true,
        primaryKey:true,
        
      },
      wa_user_id: {
        type: Sequelize.BIGINT,
        comment: "agent id or user id",
      },
      wa_wt_id:{
        type: Sequelize.BIGINT
      },
      wa_amount_balance :{
        type: Sequelize.FLOAT,
        allowNull: false,
        defaultValue: 0.0,
      },
      wa_pin :{
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: '0000',
      },
      wa_status: {
        type:Sequelize.INTEGER,
        comment: "0-inactive,1-active,2-blocked",
      },
      wa_currency:{
          type:Sequelize.STRING,
      allowNull:false,
      defaultValue:"USD",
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
    await queryInterface.dropTable('wallets');
  }
};
