const {DataTypes} = require("sequelize");
const {sequelize} = require("./index");

const Users = require("./users");

const AgentRewardWallet = sequelize.define(
    "AgentRewardWallet",{
        id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      comment: "Agent ID referencing the agents table",
    },
    amigo_points: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: "Points awarded to the agent",
    },
    amigo_points: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: "Points awarded to the agent",
    },
    },
    {
        tableName: "agent_reward_wallet",
    timestamps: true, // Adds createdAt and updatedAt fields
    }

);

AgentRewardWallet.belongsTo(Users,{
    foreignKey: "user_id",
  sourceKey: "id",
  as: "users",
})


module.exports = AgentRewardWallet;