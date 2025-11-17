const {sequelize} = require("./index");
const User = require("./users");
const {DataTypes} = require("sequelize");


const Wallet = sequelize.define("Wallet",{
    wa_id:{
        type:DataTypes.BIGINT,
        autoIncrement:true,
        primaryKey:true,
    },
    wa_user_id:{
        type:DataTypes.BIGINT,
    },
    wa_wt_id:{
        type:DataTypes.INTEGER
    },
    wa_amount_balance:{
        type:DataTypes.FLOAT,
        allowNull:false,
        defaultValue:0.0,
    },
    wa_pin:{
        type:DataTypes.INTEGER,
        allowNull:false,
        defaultValue:'0000',
    },
    wa_status:{
        type:DataTypes.INTEGER,
    },
    wa_currency:{
        type:DataTypes.STRING,
        allowNull:false,
        defaultValue:"USD",
    }
},{
    tableName:"wallets",
 timestamps: false,
  underscored: false,
    defaultScope:{
        attributes:{
            exclude:["wa_pin"]
        }
    }
});

User.hasOne(Wallet,{
    foreignKey:"wa_user_id",
    sourceKey:"user_id",
    as:"wallet"
});


Wallet.belongsTo(User,{
    foreignKey:"wa_user_id",
     targetKey: "user_id",
    as:"user"
})

module.exports = Wallet;