// models/support.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");

const Support = sequelize.define(
  "Support",
  {
    issue_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false
    },
    service_type: {
      type: DataTypes.ENUM(
        'flight',
        'hotel',
        'esim',
        'rental',
        'insurance',
        'boats',
        'transfer'
      ),
      allowNull: false
    },
    service_issue_description: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    created_by: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
   
  },
  {
    tableName: 'support',
    timestamps: true,
    underscored: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  }
);

module.exports = Support;