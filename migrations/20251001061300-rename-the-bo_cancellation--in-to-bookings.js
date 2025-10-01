'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.renameColumn(
      "bookings",                // table name
      "bo_cancellation_policy_id", // old column name
      "cancellation_policy_id"     // new column name
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.renameColumn(
      "bookings", 
      "cancellation_policy_id", 
      "bo_cancellation_policy_id"
    );
  },
};
