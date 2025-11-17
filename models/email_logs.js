const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");
const EmailLogs = sequelize.define(
  "EmailLogs",
  {
    id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },
    email_transaction_id: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    type: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    provider: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    status: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    details: {
      type: DataTypes.JSON,
      allowNull: false,
    },
    booking_id : {
      type : DataTypes.BIGINT,
      allowNull : true
    }
  },
  {
    tableName: "email_logs",
    timestamps: true,
  },
);

module.exports = EmailLogs;
