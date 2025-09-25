'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('bookings', {
      bo_id: {
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true,
      },
      bo_user_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      bo_booking_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_quotation_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_child_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_destination: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_city: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_vehicle_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_guest_name: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_guest_email: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_guest_phone: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_passenger_count: {
        type: Sequelize.TINYINT,
        allowNull: true,
      },
      bo_child: {
        type: Sequelize.TINYINT,
        defaultValue: 0,
      },
      bo_adults: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      bo_fare: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      bo_commission_amt: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      bo_assigned_price: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      bo_assigned_currency: {
        type: Sequelize.STRING,
        defaultValue: 'USD',
      },
      bo_status: {
        type: Sequelize.TINYINT,
        defaultValue: 0,
        comment: '0 booked, 1 booking started, 2 driver reached, 4 guest pickup, 3 cancel, 5 completed, 6 driver no show, 7 guest no show, 8 assigned to operator, 9 soft assign',
      },
      bo_payment_status: {
        type: Sequelize.TINYINT,
        defaultValue: 0,
        comment: '0 pending, 1 paid, 2 refunded',
      },
      bo_type: {
        type: Sequelize.ENUM('transfer', 'rental', 'experience', 'hotel', 'esim', 'ferry'),
      },
      bo_journey_type: {
        type: Sequelize.ENUM('oneway', 'return', 'single', 'multiple', 'esim', 'hotel'),
      },
      bo_booking_date: {
        type: Sequelize.DATEONLY,
        allowNull: true,
      },
      bo_booking_time: {
        type: Sequelize.TIME,
        allowNull: true,
      },
      bo_return_date: {
        type: Sequelize.DATEONLY,
        allowNull: true,
      },
      bo_return_time: {
        type: Sequelize.TIME,
        allowNull: true,
      },
      bo_stripe_key: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_payment_type: {
        type: Sequelize.ENUM('cash', 'online'),
        allowNull: true,
      },
      bo_currency: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_comment: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_extra_info: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      bo_amend_allow: {
        type: Sequelize.TINYINT,
        defaultValue: 0,
      },
      
      bo_discount_code: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_full_amount: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      bo_cancel_amount: {
        type: Sequelize.FLOAT,
        allowNull: true,
      },
      bo_cancellation_policy_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      bo_partner_ref_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_booked_by: {
        type: Sequelize.ENUM('admin', 'agent', 'website'),
        defaultValue: 'agent',
      },
      bo_duration: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      bo_provider_details: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      bo_payment_gateway: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_parent_booking_id: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_parent_agent_commission_amt: {
        type: Sequelize.FLOAT,
        defaultValue: 0,
      },
      bo_location_type: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_service_booking_id: {
        type: Sequelize.STRING,
        allowNull: true,
        unique: true,
      },
      bo_assign_reason: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      bo_converted_assign_fare: {
        type: Sequelize.FLOAT,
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
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('bookings');
  },
};
