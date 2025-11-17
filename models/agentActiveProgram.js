const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");


const AgentActiveProgram = sequelize.define(
  "AgentActiveProgram",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    program_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    activation_date: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    expire_date: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    reimburse_percentage: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    no_show_allowed: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    free_rides: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    status: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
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
    tableName: "agent_active_program",
    timestamps: false,
  },
);

AgentActiveProgram.getActiveProgramByAgentId = async (userId) => {
  try {
    const activeProgram = await AgentActiveProgram.findOne({
      where: {
        user_id: userId,
        status: true,
      },
    });
    return activeProgram;
  } catch (error) {
    throw new Error("Error fetching active program for agent ID: " + userId);
  }
};

AgentActiveProgram.plansList = () => {
  return ["operose_essentials", "operose_plus", "operose_pro"];
};

AgentActiveProgram.formatPlanName = (plan) => {
  return plan
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

module.exports = AgentActiveProgram;
