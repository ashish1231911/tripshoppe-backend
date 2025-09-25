const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");

const Region = sequelize.define(
  "Region",
  {
    id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    image_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    flag_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      allowNull: false,
    },
  },
  {
    tableName: "regions",
    timestamps: false,
  }
);

module.exports = Region;
