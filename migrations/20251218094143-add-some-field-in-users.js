'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {

    await queryInterface.addColumn('users', 'user_image', {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: ''
    });

    await queryInterface.addColumn('users', 'user_gender', {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: ''
    });

    await queryInterface.addColumn('users', 'user_designation', {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: ''
    });

    await queryInterface.addColumn('users', 'user_personal_email', {
      type: Sequelize.STRING,
      allowNull: true
    });

    await queryInterface.addColumn('users', 'user_personal_number', {
      type: Sequelize.STRING,
      allowNull: true
    });
  },

  async down(queryInterface, Sequelize) {

    await queryInterface.removeColumn('users', 'user_image');
    await queryInterface.removeColumn('users', 'user_gender');
    await queryInterface.removeColumn('users', 'user_designation');
    await queryInterface.removeColumn('users', 'user_personal_email');
    await queryInterface.removeColumn('users', 'user_personal_number');
  }
};
