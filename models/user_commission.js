const {DataTypes} = require("sequelize");
const {sequelize}= require("./index");

const UserCommission = sequelize.define(
    "UserCommission",
    {
        id:{
             type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
        },
    agent_id:{
        type: DataTypes.BIGINT,
        allowNull:false,
        references:{model:"users", key:"user_id"},
        onUpdate:"CASCADE",
        onDelete:"CASCADE"
    },
    service:{
        type:DataTypes.ENUM(
            "transfer",
            "rental",
            "esim",
            "hotel",
            "flight",
            "insurance"
        ),

        allowNull: false,
    },
    commission_type:{
        type:DataTypes.ENUM('operose', 'parent', 'own'),
        allowNull:false
    },
    commission_value:{
        type:DataTypes.BIGINT,
        allowNull:false,
       comment:"commission value in cents"
    },

    commission_value_type: {
      type: DataTypes.ENUM("fixed", "percentage"),
      allowNull: false,
    },
    status: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      allowNull: false,
    },



    },
    {
        tableName:"user_commissions"
    }
);

module.exports = UserCommission