const {DataTypes} = require("sequelize");
const {sequelize} = require("./index");
const HotelCity = require("./hotelCities");

const Locality = sequelize.define("Locality",{
    id:{
       type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false 
    },
    city_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
     name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    
    lat: {
      type: DataTypes.DECIMAL(10, 6),
      allowNull: true,
    },
     lon: {
      type: DataTypes.DECIMAL(10, 6),
      allowNull: true,
    },
    status: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
      tags: {
      type: DataTypes.JSON,
      allowNull: true,
    },
},{
    tableName: "localities",
    timestamps: true, 
});

Locality.belongsTo(HotelCity, { foreignKey: "city_id", as: "hotelCity" });

module.exports = Locality;