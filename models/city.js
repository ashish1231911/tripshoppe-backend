const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");
const Country = require("./country")

const Rental = require("./rental");


const Airport = require("./airport");


const City = sequelize.define(
  "City",
  {
    ci_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    ci_con_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    ci_name: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    ci_lat: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    ci_lng: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    ci_pretty_name: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    ci_polygon: {
      type: DataTypes.GEOMETRY,
      allowNull: true,
    },
    ci_azure_polygon_id: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "",
    },
    ci_status: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
    },
    ci_img: {
      type: DataTypes.STRING,
    },
    ci_alt: {
      type: DataTypes.STRING,
    },
    ci_title: {
      type: DataTypes.STRING,
    },
    ci_show_experience: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    ci_top_rated: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    ci_featured: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    ci_tranding: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    burger_image: {
      type: DataTypes.STRING,
    },
    burger_alt: {
      type: DataTypes.STRING,
    },
    burger_title: {
      type: DataTypes.STRING,
    },
    currency: {
      type: DataTypes.STRING,
    },
    language: {
      type: DataTypes.STRING,
    },
    best_time_to_visit: {
      type: DataTypes.STRING,
    },
    description: {
      type: DataTypes.STRING,
    },
    ci_page_data: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    ci_slug: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    additional_transfer_data: {
      type: DataTypes.JSON,
      allowNull: true,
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
    tableName: "cities",
    timestamps: false,
  },
);






Country.hasMany(City, {
  sourceKey: "con_id",
  foreignKey: "ci_con_id",
  as: "cities",
});



City.belongsTo(Country, {
  sourceKey: "con_id",
  foreignKey: "ci_con_id",
  as: "country",
});

// City.hasOne(Pricing,{
//   foreignKey : "pr_ci_id",
//   sourceKey : "ci_id",
//   as : "cityPricings"
// })

City.hasMany(Rental, {
  foreignKey: "re_ci_id",
  sourceKey: "ci_id",
  as: "cityRentalPricings",
});





Airport.belongsTo(City, {
  foreignKey: "city_id",
  targetKey: "ci_id",
  as: "city",
});


Rental.belongsTo(City, { foreignKey: "re_ci_id", as: "city" });


module.exports = City;
