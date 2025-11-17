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

    await queryInterface.createTable("wallet_transactions",{
      wat_id:{
        type:Sequelize.BIGINT,
        autoIncrement:true,
        primaryKey:true,  
      },
      wat_wa_id:{
        type: Sequelize.BIGINT,
        comment: "agent id or user id",
      },
      wat_type:{
        type:Sequelize.ENUM({
          values:["credit","debit"]
        })
      },
      wat_amount:{
        type:Sequelize.FLOAT,
       
    },
    wat_additional_data:{
      type:Sequelize.JSON,
      defaultValue:{}
    },
    createdAt:{
      type:Sequelize.DATE,
      allowNull:false,
      defaultValue:Sequelize.fn("NOW")
    },
    updatedAt: {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.fn("NOW"),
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

    await queryInterface.dropTable("wallet_transactions");
  }
};
