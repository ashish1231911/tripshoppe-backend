const {DataTypes} = require("sequelize");
const {sequelize} = require("./index");


const WalletTransaction = sequelize.define("WalletTransaction",{
    wat_id:{
        type: DataTypes.BIGINT,
        autoIncrement: true,
        primaryKey: true,
    },
    wat_wa_id:{
        type: DataTypes.BIGINT,
    },
    wat_amount:{
        type:DataTypes.FLOAT
    },
    wat_type:{
        type:DataTypes.ENUM,
        values:["credit","debit"]
    },
    wat_ref_id:{
        type:DataTypes.STRING
    },
    wat_additional_data:{
        type:DataTypes.JSON,
        defaultValue:{}
    },

    wat_currency:{
        type: DataTypes.STRING,
    },
    wat_narration: {
        type:DataTypes.STRING
    },
    createdAt :{
        type:DataTypes.DATE,
        defaultValue:DataTypes.NOW,
    },
    updatedAt: {
        type:DataTypes.DATE,
        defaultValue:DataTypes.NOW,
        allowNull:false,
    },

},{
    tableName:"wallet_transactions",
    timestamps:false,
     underscored: false,
})

module.exports = WalletTransaction;