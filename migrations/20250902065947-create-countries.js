'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('countries', {
      con_id: {
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true,
      },
      con_name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      con_status: {
        type: Sequelize.TINYINT,
        defaultValue: 1,
        comment: '0 deactivate, 1 active',
      },
      con_code: {
        type: Sequelize.STRING(5),
        allowNull: true,
      },
      flag_code: {
        type: Sequelize.STRING(5),
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      region: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      image_url: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      flag_url: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      currency: {
        type: Sequelize.STRING(10),
        allowNull: true,
      },
      mobile_prefix: {
        type: Sequelize.STRING(10),
        allowNull: true,
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('countries');
  },
};
