const {DataTypes} = require("sequelize");
const {sequelize} = require("./index")
const AgentRewardWallet = require("./agentRewardWallet");


const AgentRewardWalletTransactions = sequelize.define(
  "AgentRewardWalletTransactions",{

    id:{
        type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
   
   reward_wallet_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      comment: "References the ID in the agent_reward_wallet table",
    },

     points: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "Number of points added or deducted",
    },

    type: {
      type: DataTypes.ENUM("credit", "debit"),
      allowNull: false,
      comment:
        "Transaction type: credit for adding points, debit for deducting points",
    },

     narration: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "Optional narration or description for the transaction",
    },
    



  },{
    tableName: "agent_reward_wallet_transactions",
    timestamps: true, // Adds createdAt and updatedAt fields
  })
AgentRewardWalletTransactions.belongsTo(AgentRewardWallet, {
  foreignKey: "reward_wallet_id",
  sourceKey: "id",
  as: "rewardWallet",
});

module.exports = AgentRewardWalletTransactions;
