const express =  require("express");
const router = express.Router();

const authRouter = require("../admin/auth");
const bookingRouter = require("../admin/booking");
const agentRouter = require("../admin/user")
const hotelRouter = require("../admin/hotel");
const currencyRouter = require("./currencies")
const walletRouter = require("./wallet")

const { authenticateToken } = require("../../middlewares/adminAuth.middleware");
const permissionRouter = require("../admin/permission");




router.use("/auth", authRouter)


router.use(authenticateToken)

router.use("/agent", agentRouter);
router.use("/booking", bookingRouter);
router.use("/hotel",hotelRouter)
router.use("/currency", currencyRouter);
router.use("/permission", permissionRouter);
router.use("/wallet",walletRouter)


module.exports = router;