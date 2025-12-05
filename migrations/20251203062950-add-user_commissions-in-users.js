'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("users", 'user_commission', {
      type: Sequelize.STRING,
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_commission_value', {
      type: Sequelize.FLOAT,
      defaultValue: 0,
      allowNull: true
    });

    await queryInterface.addColumn("users", "user_commission_type", {
      type: Sequelize.TINYINT,
      defaultValue: 0
    });

    await queryInterface.addColumn("users", "transfer_commission_type", {
      type: Sequelize.ENUM('percentage', 'direct'),
      allowNull: true,
      defaultValue: 'percentage',
    });

    await queryInterface.addColumn("users", "transfer_commission_value", {
      type: Sequelize.BIGINT,
      allowNull: true,
      comment: 'Stored in cents. Divide by 100 to get actual value.',
      defaultValue: 0,
    });

    await queryInterface.addColumn("users", "hotel_commission_type", {
       type: Sequelize.ENUM('percentage', 'direct'),
      allowNull: true,
      defaultValue: 'percentage',
    });

    await queryInterface.addColumn("users", "hotel_commission_value", {
      type: Sequelize.BIGINT,
      allowNull: true,
      comment: 'Stored in cents. Divide by 100 to get actual value.',
      defaultValue: 0,
    });

    await queryInterface.addColumn("users", "esim_commission_type", {
       type: Sequelize.ENUM('percentage', 'direct'),
      allowNull: true,
      defaultValue: 'percentage',
    });

    await queryInterface.addColumn("users", "esim_commission_value", {
      type: Sequelize.BIGINT,
      allowNull: true,
      comment: 'Stored in cents. Divide by 100 to get actual value.',
      defaultValue: 0,
    });

    await queryInterface.addColumn("users", "insurance_commission_type", {
        type: Sequelize.ENUM('percentage', 'direct'),
      allowNull: true,
      defaultValue: 'percentage',
    });

    await queryInterface.addColumn("users", "insurance_commission_value", {
      type: Sequelize.BIGINT,
      allowNull: true,
      comment: 'Stored in cents. Divide by 100 to get actual value.',
      defaultValue: 0,
    });

    await queryInterface.addColumn("users", "car_rental_commission_type", {
      type: Sequelize.ENUM('percentage', 'direct'),
      allowNull: true,
      defaultValue: 'percentage',
    });

    await queryInterface.addColumn("users", "car_rental_commission_value", {
      type: Sequelize.BIGINT,
      allowNull: true,
      comment: 'Stored in cents. Divide by 100 to get actual value.',
      defaultValue: 0,
    });
    await queryInterface.addColumn("users", "flights_commission_type", {
      type: Sequelize.ENUM('percentage', 'direct'),
      allowNull: true,
      defaultValue: 'percentage',
    });

    await queryInterface.addColumn("users", "flights_commission_value", {
      type: Sequelize.BIGINT,
      allowNull: true,
      comment: 'Stored in cents. Divide by 100 to get actual value.',
      defaultValue: 0,
    });

    await queryInterface.addColumn("users", "markup_commission", {
      type: Sequelize.FLOAT,
      defaultValue: 0,
      allowNull: true
    });

    await queryInterface.addColumn("users", "markup_commission_type", {
      type: Sequelize.TINYINT,
      defaultValue: 0,
    });
  },

  async down(queryInterface, Sequelize) {
    // Remove all added columns
    await queryInterface.removeColumn("users", 'user_commission');
    await queryInterface.removeColumn("users", 'user_commission_value');
    await queryInterface.removeColumn("users", 'user_commission_type');

    await queryInterface.removeColumn("users", 'transfer_commission_type');
    await queryInterface.removeColumn("users", 'transfer_commission_value');

    await queryInterface.removeColumn("users", 'hotel_commission_type');
    await queryInterface.removeColumn("users", 'hotel_commission_value');

    await queryInterface.removeColumn("users", 'flights_commission_type');
    await queryInterface.removeColumn("users", 'flights_commission_value');

    await queryInterface.removeColumn("users", 'esim_commission_type');
    await queryInterface.removeColumn("users", 'esim_commission_value');

    await queryInterface.removeColumn("users", 'insurance_commission_type');
    await queryInterface.removeColumn("users", 'insurance_commission_value');

    await queryInterface.removeColumn("users", 'car_rental_commission_type');
    await queryInterface.removeColumn("users", 'car_rental_commission_value');

    await queryInterface.removeColumn("users", 'markup_commission');
    await queryInterface.removeColumn("users", 'markup_commission_type');

  }
};
