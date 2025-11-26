var express = require("express");
var router  = express.Router();

const dashboardController  = require("../../../controllers/agent/panel/dashboard.controller");
const { authMiddleware}  = require("../../../middlewares/userAuthMiddleware")

router.get("/currency-codes", authMiddleware, dashboardController.getCurrencyCodes)


module.exports = router;