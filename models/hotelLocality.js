const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");

const HotelLocality = sequelize.define(
    "HotelLocality",
    {
        id: {
            type: DataTypes.BIGINT,
            autoIncrement: true,
            primaryKey: true,
            allowNull: false,
        },
        hotel_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: {
                model: "hotels",
                key: "id",
            },
            onDelete: "CASCADE",
        },
        locality_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: {
                model: "localities",
                key: "id",
            },
            onDelete: "CASCADE",
        },
        createdAt: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW,
        },
        updatedAt: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW,
        },
    },
    {
        tableName: "hotel_localities",
        timestamps: true,
        indexes: [
            {
                unique: true,
                fields: ["hotel_id", "locality_id"],
            },
        ],
    }
);
module.exports = HotelLocality;
