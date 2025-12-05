var express = require('express');

var router = express.Router();
const multer = require("multer")

const settingsController = require("../../../controllers/agent/panel/setting.controller");
const {authMiddleware} = require("../../../middlewares/userAuthMiddleware");



router.get("/get-basic-details",authMiddleware, settingsController.getBasicDetails);
router.post("/save-basic-details",authMiddleware, settingsController.saveBasicDetails);
router.post("/update-password",authMiddleware, settingsController.updatePassword);
router.get("/get-company-details",authMiddleware, settingsController.getCompanyDetails);
router.post("/save-company-details",authMiddleware, multer().single("file"), settingsController.saveCompanyDetails);
router.get("/get-company-legal-details", authMiddleware, settingsController.getCompanyLegalDetails);
router.post("/save-company-legal-details",authMiddleware, multer().single("file"),settingsController.saveCompanyLegalDetails);
router.get("/get-commission-settings", authMiddleware, settingsController.getCommissionSetting);
router.post("/update-commission-status", authMiddleware, settingsController.updateCommissionStatus);
router.post("/save-commission-settings", authMiddleware, settingsController.saveCommissionSettings)


module.exports = router;