const {DataTypes} = require("sequelize");
const {sequelize} = require("./index");


const EsimBooking = sequelize.define(
  "EsimBooking",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    bo_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    plan_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    product_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    data_allowed: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    supported_sim_type: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    iscc_code: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    work_order_id: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    expiry_date: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    activated_date: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    data_usage_remaining: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    activation_code: {
      type: DataTypes.STRING,
      allowNull: true,
    },    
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
    tableName: "esim_booking",
    timestamps: true,
    underscored: true,
  }
);


module.exports = EsimBooking;
