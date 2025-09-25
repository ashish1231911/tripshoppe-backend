const {DataTypes} = require("sequelize");
const {sequelize} = require("./index");


const DiscountCoupons = sequelize.define(
    "DiscountCoupons",
    {
    co_id : {
      type : DataTypes.BIGINT,
      autoIncrement : true,
      primaryKey : true
    },
    co_code : {
      type : DataTypes.STRING,
      allowNull : false
    },
    co_amount : {
      type : DataTypes.FLOAT,
      allowNull:false,
      defaultValue : 0
    },
    co_amount_type : {
      type : DataTypes.TINYINT,
      comment : "0 flat 1 for percentage",
      allowNull : false,
      defaultValue : 0
    },
    co_use_type : {
      type : DataTypes.TINYINT,
      comment : "0 single 1 multiple use",
      allowNull : false,
      defaultValue : 0,
    },
    co_currency : {
      type : DataTypes.STRING,
      allowNull : false,
      defaultValue : "INR"
    }
  },
  {
    tableName: "discount_coupons",
    timestamps: false,
  }
);

module.exports = DiscountCoupons;