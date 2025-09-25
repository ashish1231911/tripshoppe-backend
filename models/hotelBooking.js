const {DataTypes} = require('sequelize');
const {sequelize}  = require("./index");


const HotelBooking = sequelize.define("HotelBooking",{
    hb_id:{
          type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    bo_id:{
         type: DataTypes.BIGINT,
      allowNull: false,
    },
    hb_hotel_id:{
        type: DataTypes.BIGINT,
      allowNull: false, 
    },
    hb_hotel_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
      hb_check_in_date: {
      type: DataTypes.DATE,
      allowNull: false,
    },
     hb_check_out_date: {
      type: DataTypes.DATE,
      allowNull: false,
    },

     hb_room_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
     hb_cancel_policy: {
      type: DataTypes.JSON,
      allowNull: true,
    },
     hb_guest_names: {
      type: DataTypes.JSON, // To store an array of guest names
      allowNull: true,
    },
    hb_room_details: {
      type: DataTypes.JSON,
      allowNull: true,
    },
     hb_hotel_details: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    hb_provider: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    hb_status: {
      type: DataTypes.ENUM,
      values: ["On request", "Confirmed", "Cancelled", "Vouchered", "Hold"],
    },
    hb_provider_booking_details: {
      type: DataTypes.JSON,
      allowNull: true,
    },
     hb_hotel_voucher_number: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    hb_hotel_details: {
      type: DataTypes.JSON,
      allowNull: true,
    },

     hb_provider: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },

     hb_status: {
      type: DataTypes.ENUM("On request", "Confirmed", "Cancelled", "Vouchered", "Hold"),
      allowNull: false,
      defaultValue: "On request",
    },


    
    hb_provider_booking_details: {
      type: DataTypes.JSON,
      allowNull: true,
    },


    hb_hotel_voucher_number: {
      type: DataTypes.TEXT("long"),
      allowNull: true,
    },

    pr_booking_id: {
      type: DataTypes.STRING,
      allowNull: true,

    },

    hb_supplier_status: {
      type: DataTypes.ENUM("Confirmed", "Vouchered", "Cancelled", "Hold", "Pending"),
      allowNull: false,
      defaultValue: "Pending",
    },


      hb_check_in_time: {
      type: DataTypes.TIME,
      allowNull: true,
    },

    hb_check_out_time: {
      type: DataTypes.TIME,
      allowNull: true,
    },


     hb_policy: {
      type: DataTypes.JSON,
      allowNull: true,
    },

     hb_free_cancellation_available: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false,
    },

    hb_free_cancellation_till: {
      type: DataTypes.DATE,
      allowNull: true,
    },

     hb_hold_available_till: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      allowNull: false,
    },


},{
   tableName: "hotel_booking",
    timestamps: true, // createdAt and updatedAt will be handled automatically
    createdAt: "createdAt",
    updatedAt: "updatedAt", 
})


module.exports = HotelBooking;