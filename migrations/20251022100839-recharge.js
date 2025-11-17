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

    await queryInterface.createTable("recharge",{
      re_id:{
        type:Sequelize.BIGINT,
        autoIncrement:true,
        primaryKey:true
      },
      re_wa_id:{
        type:Sequelize.BIGINT,
        allowNull:false,
      },
      re_user_id:{
        type:Sequelize.BIGINT,
        allowNull:false
      },
      re_amount:{
        type:Sequelize.FLOAT,
        allowNull:false
      },
      re_currency:{
        type:Sequelize.STRING,
        allowNull:false
      },
   
      re_payment_status:{
        type:Sequelize.TINYINT,
        allowNull:false,
        defaultValue:0,
        comment:"0 pending, 1 paid"
      },

      payment_details:{
        type:Sequelize.JSON,
        allowNull:true
      },

      re_payment_gateway:{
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
    })

  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
    await queryInterface.dropTable("recharge")
  }
};
