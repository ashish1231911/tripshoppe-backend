const { DataTypes } = require("sequelize");
const { sequelize } = require("./index");
const AdminRole = require("./admin_roles");
const AdminPermission = require("./admin_permissions");

const AdminRolePermission = sequelize.define(
  "AdminRolePermission",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    role_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: AdminRole,
        key: "id",
      },
    },
    permission_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: AdminPermission,
        key: "id",
      },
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
    tableName: "admin_role_permissions",
    timestamps: false,
  },
);

AdminPermission.hasMany(AdminRolePermission, {
  foreignKey: "permission_id",
  as: "rolePermissions",
});

module.exports = AdminRolePermission;
