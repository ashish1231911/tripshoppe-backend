var express = require("express");
var router  = express.Router();

const dashboardController  = require("../../../controllers/agent/panel/dashboard.controller");
const { authMiddleware}  = require("../../../middlewares/userAuthMiddleware")

router.get("/currency-code", authMiddleware, dashboardController.getCurrencyCodes)


module.exports = router;