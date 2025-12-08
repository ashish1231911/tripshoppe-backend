'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add index on `id` column of hotel_cities
    await queryInterface.addIndex("hotel_cities", ["id"], {
      name: "idx_hotel_cities_id",
    });

    // Add index on `name` column of hotel_cities
    await queryInterface.addIndex("hotel_cities", ["name"], {
      name: "idx_hotel_cities_name",
    });
  },


  async down(queryInterface, Sequelize) {
    // Remove index on `id`
    await queryInterface.removeIndex("hotel_cities", "idx_hotel_cities_id");
        await queryInterface.removeIndex("hotel_cities", "idx_hotel_cities_name");
  }
};
