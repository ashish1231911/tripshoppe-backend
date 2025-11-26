var express = require("express");
var router = express.Router();


const walletController = require("../../controllers/admin/wallet.controller");


router.post("/transactions", walletController.getTransactions);
router.post("/wallet-stats", walletController.getDashboardStats);

module.exports = router;