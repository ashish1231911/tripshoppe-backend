const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");

const VehicleImage = sequelize.define(
  "VehicleImage",
  {
    ve_im_id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    im_ve_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      default : ''
    },
    ve_im_url: {
      type: DataTypes.STRING,
      allowNull: false,
      default: "",
    }

  },
  {
    tableName: "vehicle_images",
    timestamps: false,
  }
);

module.exports = VehicleImage;
