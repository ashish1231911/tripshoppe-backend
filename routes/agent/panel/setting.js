var express = require('express');

var router = express.Router();

const settingsController = require("../../../controllers/agent/panel/setting.controller");
const {authMiddleware} = require("../../../middlewares/userAuthMiddleware");



router.get("/get-basic-details",authMiddleware, settingsController.getBasicDetails);
router.post("/save-basic-details",authMiddleware, settingsController.saveBasicDetails);
router.post("/update-password",authMiddleware, settingsController.updatePassword);

module.exports = router;