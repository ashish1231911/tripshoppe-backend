const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");

const Recharge = sequelize.define(
  "Recharge",
  {
    re_id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
    re_wa_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    re_user_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    re_amount: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    re_currency: {
      type: DataTypes.STRING,
      allowNull: false,
    },
   
    payment_details: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    re_payment_status: {
      type: DataTypes.TINYINT,
      allowNull: false,
      defaultValue: 0,
      comment: "0 pending , 1 paid",
    },
    re_payment_gateway: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "recharge",
    timestamps: false,
  },
);

module.exports = Recharge;
