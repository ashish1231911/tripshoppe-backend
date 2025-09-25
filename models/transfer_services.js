const {DataTypes} = require("sequelize");
const {sequelize} = require("./index");

const TransferServicePricing =  require("./transfer_service_pricing");


const TransferServices = sequelize.define(
    "TransferServices",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
            allowNull: false,
        },
        name: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        description:{
            type: DataTypes.STRING,
            allowNull: true,
        }
    },{
        tableName: "transfer_services",
    timestamps: true, 
    }
);

TransferServices.hasMany(TransferServicePricing,{
    foreignKey: "service_id",
    sourceKey: "id",
    as: "service_pricing"
});

TransferServicePricing.belongsTo(TransferServices, {
 foreignKey: "service_id",
  sourceKey: "id",
  as: "transfer_service",
})


module.exports = TransferServices;