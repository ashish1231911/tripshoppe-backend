const { DataTypes } = require("sequelize");
const {sequelize} = require("./index");


const TransferServicePricing = sequelize.define(
    "TransferServicePricing",
    {
     id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,

     }  ,
     city_id:{
        type: DataTypes.INTEGER,
        allowNull: false,
     },
     service_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
     },
     price:{
        type:DataTypes.DECIMAL(10,2),
        allowNull: false,
     },
     currency:{
        type: DataTypes.STRING(3),
        allowNull: false,
     },
     status:{
        type: DataTypes.BOOLEAN,
        allowNull: false,
     },
     tag:{
        type:DataTypes.STRING,
        allowNull:true,
     }
    },
    {
        tableName: "transfer_service_pricing",
        timestamps: false,
    }
);

module.exports = TransferServicePricing;