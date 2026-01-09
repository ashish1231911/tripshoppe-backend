'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('users', 'user_image', {
      type: Sequelize.STRING,
      allowNull: true,
      defaultValue: '',
    });

    await queryInterface.changeColumn('users', 'user_gender', {
      type: Sequelize.STRING,
      allowNull: true,
      defaultValue: '',
    });

    await queryInterface.changeColumn('users', 'user_designation', {
      type: Sequelize.STRING,
      allowNull: true,
      defaultValue: '',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('users', 'user_image', {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: '',
    });

    await queryInterface.changeColumn('users', 'user_gender', {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: '',
    });

    await queryInterface.changeColumn('users', 'user_designation', {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: '',
    });
  }
};
