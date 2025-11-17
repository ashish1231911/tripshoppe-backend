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
   await queryInterface.createTable("agent_reward_wallet",{
    id:{
      type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
    },
    user_id:{
      type:Sequelize.INTEGER,
      allowNull:false,
       comment: "Agent ID referencing the agents table",
    },
    amigo_points:{
       type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: "Points awarded to the agent",
    },
      status: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true, // Default to active (true)
        comment:
          "Status of the reward wallet: true for active, false for inactive",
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
    await queryInterface.dropTable("agent_reward_wallet");
  }
};
