const { DataTypes } = require('sequelize');
const { sequelize } = require('./index');
const User = require('./users');

const AgentAccount = sequelize.define(
    'AgentAccounts',
    {
        aac_id: {
            type: DataTypes.BIGINT,
            autoIncrement: true,
            primaryKey: true,
            allowNull: false,
        },
        aac_user_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
        },
        aac_account_number: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },
        aac_ifsc_swift: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },
        aac_iban: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        aac_account_holder_name: {
            type: DataTypes.STRING(255),
            allowNull : true,
            defaultValue : ""
        },
        aac_account_country: {
            type: DataTypes.STRING(255),
            allowNull : true
        },
        aac_bank_address: {
            type: DataTypes.STRING(255),
            allowNull : true,
            defaultValue : ""
        },
        aac_status: {
            type: DataTypes.TINYINT,
            defaultValue : 0
        },
        aac_bank_name : {
            type : DataTypes.STRING(255),
            allowNull:true
        },
        aac_micr_code : {
            type : DataTypes.STRING(255),
            allowNull:true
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
        tableName: 'agent_accounts',
        timestamps: false,
      
    }
);

Agent.hasOne(AgentAccount, {
    foreignKey: 'aac_user_id',
    sourceKey: 'user_id',
    as: 'agentAccount'
  });
  
  AgentAccount.belongsTo(User, {
    foreignKey: 'aac_user_id',
     targetKey: 'user_id',
    as: 'user'
  });
module.exports = AgentAccount;