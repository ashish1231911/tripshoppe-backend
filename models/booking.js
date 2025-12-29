const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");
const HotelBooking =  require("./hotelBooking");
const  {getCurrencySymbol}   = require("../helpers/currency.helper")
const User = require("./users");
const Vehicle = require("./vehicle");
const City = require("./city");
const EsimBooking = require("./EsimBooking");


const Booking = sequelize.define(
  "Booking",
  {
    bo_id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
    bo_service_booking_id: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    bo_user_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    // bo_op_id: {
    //   type: DataTypes.BIGINT,
    //   allowNull: true,
    // },
    bo_booking_id: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    bo_quotation_id: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    bo_child_id: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    bo_from: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    bo_destination: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    bo_city: {
      type: DataTypes.BIGINT,
    },
    bo_booked_by: {
      type: DataTypes.ENUM,
      values: ["agent", "admin", "website"],
    },
    bo_vehicle_id: {
      type: DataTypes.BIGINT,
    },
    bo_guest_name: {
      type: DataTypes.STRING,
    },
    bo_guest_email: {
      type: DataTypes.STRING,
    },
    bo_guest_phone: {
      type: DataTypes.STRING,
    },
    bo_passenger_count: {
      type: DataTypes.TINYINT,
      default: 1,
    },
    bo_adults: {
      type: DataTypes.TINYINT,
      default: 1,
    },
    bo_child: {
      type: DataTypes.TINYINT,
      default: 0,
    },
    bo_luggage: {
      type: DataTypes.TINYINT,
      default: 1,
    },
    bo_duration: {
      type: DataTypes.TINYINT,
    },
    bo_fare: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    bo_assigned_price: {
      type: DataTypes.FLOAT,
      allowNull: true,
    },
    bo_assigned_currency: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: "USD",
    },
    bo_commission_amt: {
      type: DataTypes.FLOAT,
      allowNull: true,
    },
    bo_parent_agent_commission_amt: {
      type: DataTypes.FLOAT,
      allowNull: true,
      defaultValue: 0.0,
    },
    bo_status: {
      type: DataTypes.TINYINT,
      allowNull: false,
      defaultValue: 0,
      comment:
        "0 booked ,1 booking started, 2 driver reached, 4 guest pickup, 3 cancel, 5 completed, 6 dirver no show ,7 guest no show, 8 assigned to operator, 9 soft assign, 10 booking approval pending",
    },
    bo_payment_status: {
      type: DataTypes.TINYINT,
      allowNull: false,
      defaultValue: 0,
      comment: "0 pending , 1 paid, 2 refunded",
    },
    bo_type: {
      type: DataTypes.ENUM,
      values: ["transfer", "rental", ,"esim","hotel","ferry","flight","insurance"],
    },
    bo_journey_type: {
      type: DataTypes.ENUM,
      values: ["oneway", "return", "single", "multiple", "esim"],
    },
    bo_booking_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    bo_booking_time: {
      type: DataTypes.TIME,
      allowNull: false,
    },
    bo_return_date: {
      type: DataTypes.DATEONLY,
    },
    bo_return_time: {
      type: DataTypes.TIME,
    },
    bo_stripe_key: {
      type: DataTypes.STRING,
    },
    bo_payment_type: {
      type: DataTypes.ENUM,
      values: ["wallet", "online"],
    },
    bo_currency: {
      type: DataTypes.STRING,
    },
    bo_comment: {
      type: DataTypes.STRING,
    },
    bo_extra_info: {
      type: DataTypes.JSON,
    },
    bo_amend_allow: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    bo_coupon_code: {
      type: DataTypes.STRING,
    },
    bo_full_amount: {
      type: DataTypes.FLOAT,
    },
    bo_discount_amount: {
      type: DataTypes.FLOAT,
    },
    cancellation_policy_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0,
    },
    bo_partner_ref_id: {
      type: DataTypes.STRING,
    },
    currencyFare: {
      type: DataTypes.VIRTUAL,
      get() {
        var currency_symbol = getCurrencySymbol(this.bo_currency);
        return `${currency_symbol}${this.bo_fare}`;
      },
    },
    AssignedCurrencyFare: {
      type: DataTypes.VIRTUAL,
      get() {
        var currency_symbol = getCurrencySymbol(this.bo_assigned_currency);
        return `${currency_symbol}${this.bo_assigned_price??0}`;
      },
    },
    // bo_loss_assign_reason: {
    //   type: DataTypes.STRING,
    //   allowNull: true,
    //   comment: "Reason for assigning at a loss (if applicable)",
    // },
    // bo_converted_assign_fare: {
    //   type: DataTypes.FLOAT,
    //   allowNull: true,
    //   comment: "Assigned fare after converting to booking currency(agent currency)",
    // },
     ConvertedAssignedFare: {
      type: DataTypes.VIRTUAL,
      get() {
        var currency_symbol = getCurrencySymbol(this.bo_currency);
        return `${currency_symbol}${this.bo_converted_assign_fare??'0'}`;
      },
    },
    booking_status_text: {
      type: DataTypes.VIRTUAL,
      get() {
        const BookingStatus = {
          0: "BOOKED",
          1: "BOOKING_STARTED",
          2: "DRIVER_REACHED",
          3: "CANCELLED",
          4: "GUEST_PICKUP",
          5: "COMPLETED",
          6: "DRIVER_NO_SHOW",
          7: "GUEST_NO_SHOW",
          8: "ASSIGNED",
          9:"SOFT ASSIGNED"
        };
        return BookingStatus[this.bo_status];
      },
    },
    bo_payment_details: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    bo_payment_gateway: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    bo_location_type: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: "location",
    },
    // parent_booking_id: {
    //   type: DataTypes.STRING,
    //   allowNull: true,
    // },
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      allowNull: false,
    },
    updatedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      allowNull: false,
    },
  },
  {
    tableName: "bookings",
    timestamps: false,
  },
);

User.hasMany(Booking,{
  foreignKey:"bo_user_id",
  sourceKey:"user_id",
  as:"bookings"
})


Booking.hasOne(Vehicle, {
  as: "vehicle",
  foreignKey: "ve_id",
  sourceKey: "bo_vehicle_id",
});

Booking.hasOne(City, {
  as: "city",
  foreignKey: "ci_id",
  sourceKey: "bo_city",
});

Booking.hasOne(EsimBooking, {
  foreignKey: "bo_id",
  sourceKey: "bo_id",
  as: "esimBooking",
});


Booking.belongsTo(User,{
  foreignKey:"bo_user_id",
 targetKey: "user_id",
  as:"users"
})

Booking.hasOne(HotelBooking,{
  foreignKey:"bo_id",
  sourceKey:"bo_id",
  as:"hotelBooking"
})

module.exports = Booking;
