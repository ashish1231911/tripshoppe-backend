'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
   
    await queryInterface.createTable("hotel_localities",{
      id: {
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      hotel_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: {
          model: 'hotels', // table name
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
       locality_id:{
         type: Sequelize.BIGINT,
        allowNull: false,
        references: {
          model: 'localities', // table name
          key: 'id',
        },
        onDelete: 'CASCADE',
       },
       createdAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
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
     await queryInterface.dropTable('hotel_localities');
  }
};
