const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");
const VehicleImage = require("./vehicle_image");

const Vehicle = sequelize.define(
  "Vehicle",
  {
    ve_id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    ve_class: {
      type: DataTypes.STRING,
      allowNull: false,
      default : ''
    },
    ve_nick_name : {
      type : DataTypes.STRING
    },
    ve_premium : {
      type : DataTypes.BOOLEAN,
      defaultValue:false
    },
    ve_max_capacity: {
      type: DataTypes.STRING,
      allowNull: false,
      default: 1,
    },
    ve_luggage_capacity: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    ve_tags: {
      type: DataTypes.JSON,
      allowNull: false,
    },
    ve_status: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      default : 1
    },
    ve_similar_types : {
      type : DataTypes.STRING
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
  },
  {
    tableName: "vehicles",
    timestamps: false,
  }
);

Vehicle.hasMany(VehicleImage,{
  foreignKey: "im_ve_id",
  sourceKey : "ve_id",
  as : "vehicleImages"
})

module.exports = Vehicle;
