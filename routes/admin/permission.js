const express = require("express");
const router = express.Router();

const PermissionController = require("../../controllers/admin/permission.controller");

router.get("/role-list", PermissionController.RolesList);
router.post("/register", PermissionController.register);
router.post("/update-user", PermissionController.updateUser);
router.post("/users-list", PermissionController.adminUserList);
router.get("/get-user/:id", PermissionController.getUser);
router.get("/permissions-list", PermissionController.permissionsList);

module.exports = router;
