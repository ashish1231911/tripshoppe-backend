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
   await queryInterface.createTable("otp",{
    id:{
        type:Sequelize.CHAR(36),
        primaryKey: true,
        allowNull: false,
      },
       user_id:{
        type:Sequelize.CHAR(36),
        allowNull: false,
      },
      otp:{
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      expires_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },

      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },

      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },

      validated_at:{
        type: Sequelize.DATE,
        allowNull: true,
      },

      status:{
        type: Sequelize.ENUM("pending", "validated", "expired"),
        allowNull: false,
        defaultValue: "pending",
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
    await queryInterface.dropTable("otp");
  }
};
