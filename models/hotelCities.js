const {DataTypes} = require("sequelize");
const {sequelize} = require("./index");

const HotelCity = sequelize.define(
    "HotelCity",
    {
        id:{
            type:DataTypes.BIGINT,
            autoIncrement:true,
            primaryKey:true,
            allowNull:false
        },
        name:{
            type:DataTypes.STRING(255),
            allowNull:false,
        },
        rezlive_city_code:{
            type:DataTypes.STRING(100),
            allowNull:true,
        },
        country_code:{
            type:DataTypes.STRING(10),
            allowNull:true
        },
        country_name:{
            type:DataTypes.STRING(255),
            allowNull:true
        },
        createdAt:{
            type:DataTypes.DATE,
            defaultValue:DataTypes.NOW,
        },
        updatedAt:{
            type:DataTypes.DATE,
            defaultValue:DataTypes.NOW
        }
    },{
        tableName:"hotel_cities",
        timestamps:true
    }
)

module.exports = HotelCity;