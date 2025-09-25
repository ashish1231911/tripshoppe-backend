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
    await queryInterface.createTable('hotel_booking',{
        hb_id: {
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true,
      },
       bo_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
      },
       hb_hotel_id : {
        type : Sequelize.BIGINT,
        allowNull : false
      },
      hb_hotel_name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
       hb_check_in_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
       hb_check_out_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
        hb_room_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
       hb_cancel_policy: {
        type: Sequelize.JSON,
        allowNull: true,
      },
       hb_guest_names: {
        type: Sequelize.JSON, // To store an array of guest names
        allowNull: true,
      },
       hb_room_details: {
        type: Sequelize.JSON, // To store an array of guest names
        allowNull: true,
      },

      hb_hotel_details:{
         type: Sequelize.JSON,
         allowNull: true,
      },
      hb_provider:{
        type: Sequelize.STRING,
      allowNull: true,
      },
      hb_status:{
         type: Sequelize.ENUM('On request', 'Confirmed', 'Cancelled', 'Vouchered','Hold'),
      defaultValue: 'On request',
      allowNull: false,
      },
      hb_provider_booking_details:{
       type: Sequelize.JSON,
      allowNull: true,
      },
      hb_hotel_voucher_number:{
      type: Sequelize.TEXT('long'),
      allowNull: true,
      },
      pr_booking_id:{
      type: Sequelize.STRING,
      allowNull: true
      },
      hb_supplier_status:{
      type: Sequelize.ENUM('Confirmed', 'Vouchered', 'Cancelled', 'Hold', 'Pending'),
      defaultValue: 'Pending',
      allowNull: false,
      },
      hb_check_in_time:{
      type: Sequelize.TIME,
      allowNull: true,
      },
      hb_check_out_time:{
      type: Sequelize.TIME,
      allowNull: true,
      },
      hb_policy:{
      type: Sequelize.JSON,
      allowNull: true,
      },

      hb_free_cancellation_available:{
      type: Sequelize.BOOLEAN,
      allowNull: true,
      defaultValue: false,
      comment: 'Indicates if free cancellation is available',
      },

      hb_free_cancellation_till:{
      type: Sequelize.DATE,
      allowNull: true,
      comment: 'Deadline for free cancellation',
      },
      hb_hold_available_till:{
      type: Sequelize.DATE,
      allowNull: true,
      comment: 'Deadline till which the booking is on hold',
      },
       createdAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
      updatedAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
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

    await queryInterface.dropTable('hotel_booking')
  }
};
