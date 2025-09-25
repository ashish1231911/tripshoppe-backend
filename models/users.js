const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");

const User = sequelize.define(
  "User",
  {
    user_id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    user_fname: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    user_lname: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    user_email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true,
      },
    },
    user_phone_no: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    user_password: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    user_role: {
      type: DataTypes.ENUM("employee", "admin"),
      allowNull: false,
      defaultValue: "employee",
    },
    user_email_verified: {
      type: DataTypes.TINYINT(1),
      defaultValue: 0,
    },
    user_email_otp: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
      currency: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "INR", // 👈 matches your migration
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "users",
    timestamps: false, 
    underscored: true, 
  }
);

module.exports = User;
