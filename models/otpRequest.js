const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");

const OtpRequest = sequelize.define(
  "OtpRequest",
  {
    id: {
      type: DataTypes.UUID,
     defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    otp: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
     created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    validated_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  
    status: {
      type: DataTypes.ENUM("pending", "validated", "expired"),
      allowNull: false,
      defaultValue: "pending",
    },
  },
  {
    tableName: "otp",
    timestamps: false, // since your migration has no created_at / updated_at fields
  }
);

module.exports = OtpRequest;
