const express =  require("express");
const router = express.Router();

const authRouter = require("../admin/auth");


router.use("/auth", authRouter);
const PermissionRouter = require("./permission");
const bookingRouter = require("../admin/booking");
const agentRouter = require("./user")


const { authenticateToken } = require("../../middlewares/adminAuth.middleware");



router.use(authenticateToken)

router.use("/permission", PermissionRouter);
router.use("/booking", bookingRouter);
router.use("/agent", agentRouter)
module.exports = router;