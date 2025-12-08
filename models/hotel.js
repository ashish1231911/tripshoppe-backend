const {DataTypes} = require('sequelize');
const {sequelize} = require("./index");
const City = require("./city");
const HotelCity = require("./hotelCities");
const Locality=require("./locality");


const Hotel = sequelize.define(
    "Hotel",
    {
        id:{
            type:DataTypes.BIGINT,
            autoIncrement:true,
            primaryKey:true,
            allowNull:false
        },
        name:{
            type:DataTypes.STRING,
            allowNull:false
        },
        description: {
      type: DataTypes.JSON, 
      allowNull: true
    },
    rating: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
     geolocation: {
      type: DataTypes.JSON,
      allowNull: true 
    },
    address: {
      type: DataTypes.TEXT,
      allowNull: true // full address object
    },
    address_obj: {
      type: DataTypes.JSON,
      allowNull: true // full address object
    },
   thumb_img: {
  type: DataTypes.TEXT,
  allowNull: true,

},
    images: {
      type: DataTypes.JSON,
      allowNull: true
    },
    facilities: {
      type: DataTypes.JSON,
      allowNull: true
    },
    property_type: {
      type: DataTypes.STRING,
      allowNull: true
    },

    contact: {
      type: DataTypes.JSON,
      allowNull: true
    },

    provider_ids: {
      type: DataTypes.JSON,
      allowNull: true // JSON object of all provider-hotel IDs
    },
    review_rating: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    review_count: {
      type: DataTypes.INTEGER,
      allowNull: true
    },

    city_id: {
      type: DataTypes.BIGINT,
      allowNull: true
    },

         featured: {
        type: DataTypes.TINYINT,
        allowNull: true,
        defaultValue: 0,
      },
      trending: {
        type: DataTypes.TINYINT,
        allowNull: true,
        defaultValue: 0,
      },
      popular: {
        type: DataTypes.TINYINT,
        allowNull: true,
        defaultValue: 0,
      },
    tags: {
      type: DataTypes.JSON, // e.g., ["luxury", "budget", "family"]
      allowNull: true,
    },
    last_fetched_price: {
      type: DataTypes.JSON,
      allowNull: true
    },
     last_price_updated_at: {
      type: DataTypes.DATE,
      allowNull: true
    },
    is_deleted: {
      type: DataTypes.TINYINT,
      allowNull:true,
      defaultValue: 0
    },
      tags: {
      type: DataTypes.JSON, // e.g., ["luxury", "budget", "family"]
      allowNull: true,
    },
    tripjack_id: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      rezlive_id : {
       type: DataTypes.STRING(50),
        allowNull: true,
    },
       confidence_score : {
      type : DataTypes.DOUBLE,
      allowNull : true,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      allowNull: false
    }

    },{
        tableName:"hotelsv2",
        timestamps:false
    }
);

Hotel.belongsTo(City, { foreignKey: "city_id", as: "city" });
Hotel.belongsTo(HotelCity, { foreignKey: "city_id", as: "hotelCity" });
Hotel.belongsToMany(Locality, { through: 'hotel_localities', foreignKey: 'hotel_id', otherKey: 'locality_id', as: 'localities', });

module.exports = Hotel;