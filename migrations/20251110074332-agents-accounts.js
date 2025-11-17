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
    await queryInterface.createTable("agent_accounts",{
      aac_id: {
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true
      },
      aac_user_id:{
        type : Sequelize.BIGINT,
        allowNullL:true
      },
      aac_account_number : {
        type : Sequelize.STRING,
          allowNullL:true
      },
      aac_ifsc_swift:{
        type : Sequelize.STRING,
          allowNullL:true
      },
      aac_iban : {
        type: Sequelize.STRING,
          allowNullL:true
      },
      aac_account_holder_name : {
        type : Sequelize.STRING,
          allowNullL:true
      },
      aac_account_country : {
        type : Sequelize.STRING,
          allowNullL:true
      },
      aac_bank_address:{
        type : Sequelize.STRING,
          allowNullL:true
      },
      aac_status : {
        type : Sequelize.TINYINT,
        comment : "0 deactive ,1 active",
        defaultValue : 0
      },
      aac_bank_name:{
 type : Sequelize.STRING,
          allowNullL:true
      },
      aac_micr_code:{
         type : Sequelize.STRING,
          allowNullL:true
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
     await queryInterface.dropTable('agent_accounts');
  }
};
