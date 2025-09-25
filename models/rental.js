const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");


const Rental = sequelize.define(
    'Rental',
    {
        // Model attributes are defined here
        re_id: {
            type: DataTypes.BIGINT,
            autoIncrement: true,
            primaryKey: true,
            allowNull: false,
        },
        re_ci_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
        },
        re_ve_id: {
            type: DataTypes.BIGINT,
        },
        re_min_hours: {
            type: DataTypes.INTEGER,
        },
        re_price_per_hour: {
            type: DataTypes.FLOAT,
        },
        re_price_per_day: {
            type: DataTypes.FLOAT,
        },
        re_extra_hour: {
            type: DataTypes.FLOAT,
        },
        re_driver_lang: {
            type: DataTypes.STRING(100),
        },
        re_status: {
            type: DataTypes.BOOLEAN,
        },
        re_currency : {
            type : DataTypes.STRING,
            allowNull : false,
            defaultValue : "USD"
        },
        re_cancellation_policy_id : {
            type : DataTypes.BIGINT,
            allowNull : false,
            defaultValue : 0
        },
        re_waiting_policy_id : {
            type : DataTypes.BIGINT,
            allowNull : false,
            defaultValue : 0
        },
        createdAt: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW,
        },
        updatedAt: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW,
        }
    },
    {
        tableName: 'rentals',
        timestamps: false,
    }
);



module.exports = Rental;
