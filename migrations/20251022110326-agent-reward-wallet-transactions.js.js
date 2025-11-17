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
    await queryInterface.createTable("agent_reward_wallet_transactions",{
      id:{
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true,
      },

      reward_wallet_id:{
        type:Sequelize.BIGINT,
        allowNull:false,
        comment: "References the ID in the agent_reward_wallet table",
      },
      points:{
        type:Sequelize.INTEGER,
        allowNull:false,
        comment:"Number of points added or deducted"
      },
       type: {
        type: Sequelize.ENUM("credit", "debit"),
        allowNull: false,
        comment:
          "Transaction type: credit for adding points, debit for deducting points",
      },
      narration: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: "Optional narration or description for the transaction",
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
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
    await queryInterface.dropTable("agent_reward_wallet_transactions");
  }
};
