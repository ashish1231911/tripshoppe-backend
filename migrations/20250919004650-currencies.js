'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('currencies', {
      cur_id: {
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      cur_name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      cur_code: {
        type: Sequelize.STRING(10),
        allowNull: false,
      },
      cur_symbol: {
        type: Sequelize.STRING(10),
        allowNull: false,
      },
      cur_exchange_rate: {
        type: Sequelize.FLOAT,
        allowNull: false,
      },
      cur_global: {
        type: Sequelize.BOOLEAN,
        defaultValue: false,
        allowNull: false,
      },
      createdAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
      updatedAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('currencies');
  }
};
