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

    await queryInterface.createTable("otp_requests", {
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
      validated_at:{
        type: Sequelize.DATE,
        allowNull: true,
      },
      device:{
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      browser:{
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      ip_address:{
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      location:{
        type: Sequelize.STRING(255),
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

    await queryInterface.dropTable("otp_requests");
  }
};
