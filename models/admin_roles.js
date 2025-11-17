const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");
const AdminRolePermission = require("./admin_role_permissions");
const AdminPermission = require("./admin_permissions");

const AdminRole = sequelize.define(
  "AdminRole",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "admin_roles",
    timestamps: false,
  },
);

AdminRole.hasMany(AdminRolePermission, {
  foreignKey: "role_id",
  sourceKey: "name", 
  as: "rolePermissions",
});

AdminRolePermission.belongsTo(AdminRole, {
  foreignKey: "role_id",
    targetKey: "name",
  as: "role",
});

AdminRolePermission.belongsTo(AdminPermission, {
  foreignKey: "permission_id",
  as: "permission",
});
module.exports = AdminRole;
