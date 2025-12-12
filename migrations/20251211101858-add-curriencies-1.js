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
    await queryInterface.createTable("currencies1", {
      cur_id: {
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true
      },
      cur_name: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      cur_code: {
        type: Sequelize.STRING(10),
        allowNull: false
      },
      cur_symbol: {
        type: Sequelize.STRING(10),
        allowNull: false
      },
      cur_exchange_rate: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: true
      },
      cur_global: {
        type: Sequelize.TINYINT(1),
        allowNull: false,
        defaultValue: 0,
        comment: "0 = not global, 1 = global"
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: null
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: null
      }
    });
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
    await queryInterface.dropTable('currencies1');
  }
};