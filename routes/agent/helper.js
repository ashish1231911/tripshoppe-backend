const express = require('express');
const router = express.Router();

const helperController  = require('../../controllers/agent/helper.controller'); 
const {authMiddleware} = require("../../middlewares/userAuthMiddleware")

router.get("/city-search", authMiddleware, helperController.city_search);
router.get("/currency-list",authMiddleware, helperController.getCurrencyCodes);
module.exports = router;
