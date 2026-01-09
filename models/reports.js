const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");

const Report = sequelize.define(
  "Report",
  {
    report_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    report_name: {
      type: DataTypes.STRING,
      allowNull: false
    },
    report_type: {
      type: DataTypes.ENUM('yearly', 'monthly', 'custom'),
      defaultValue: 'yearly',
      allowNull: false
    },
   
    services_filter: {
      type: DataTypes.JSON,
      allowNull: true
    },
    total_bookings: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false
    },
    total_spend: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0,
      allowNull: false
    },
    currency: {
      type: DataTypes.STRING(3),
      defaultValue: 'INR',
      allowNull: false
    },
    summary_data: {
      type: DataTypes.JSON,
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('draft', 'generated', 'scheduled'),
      defaultValue: 'generated',
      allowNull: false
    },
    file_path: {
      type: DataTypes.STRING,
      allowNull: true
    },
    created_by: {
      type: DataTypes.INTEGER,
      allowNull: true
    }
  },
  {
    tableName: 'reports',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    underscored: true
  }
);

module.exports = Report;