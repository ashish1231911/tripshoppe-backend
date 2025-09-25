const {DataTypes} = require("sequelize");
const {sequelize} = require("./index");

const Country = sequelize.define(
  "Country",
  {
    con_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    con_name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    con_status: {
      type: DataTypes.TINYINT,
      allowNull: false,
    },
    con_code: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    flag_code: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    region: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    image_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    flag_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    currency : {
      type : DataTypes.STRING,
      allowNull : true
    },
    mobile_prefix : {
      type : DataTypes.STRING,
      allowNull : true,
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
    tableName: "countries",
    timestamps: false,
  }
);


module.exports = Country;