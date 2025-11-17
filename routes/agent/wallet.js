var express = require("express");
var router = express.Router();
const walletController = require("../../controllers/agent/wallet.controller");
const {authMiddleware}  = require("../../middlewares/userAuthMiddleware")

/* GET users listing. */
router.get("/get-balance",authMiddleware, walletController.getBalance);
router.post("/transactions",authMiddleware, walletController.getTransactions);
router.post("/reward/transactions",authMiddleware, walletController.getRewardTransactions);
router.get("/panel/wallet-stats",authMiddleware, walletController.getDashboardStats);
router.post("/panel/recharge-init",authMiddleware, walletController.rechargeInit);
router.post("/panel/initiate-recharge-payment",authMiddleware,walletController.rechargePayment);
// router.post("/panel/update-recharge-payment", authMiddleware,walletController.updateRechargePayment);
router.post("/panel/verify-payment", authMiddleware,walletController.updateRechargePayment);
// router.post("/panel/verify-payment", authMiddleware,walletController.confirmPayment);
router.get("/panel/redeem-reward-points-init",authMiddleware,walletController.redeemRewardPointsInit);
router.get("/panel/redeem-reward-points-recharge", authMiddleware,walletController.RewardRedeemRecharge);

router.post( "/panel/redeem-reward-points-plan",authMiddleware, walletController.RewardRedeemPlan);


module.exports = router;
