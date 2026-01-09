const express = require("express");
const router = express.Router();
const authRouter = require("./auth");
const bookingRouter = require("./booking");
const rentalRouter = require("./rental")
const panelBookingRouter = require("./panel/booking");
const esimRouter =  require("./panel/esim");
const dashboardRouter = require("./panel/dashboard")

const hotelRouter = require("./hotel");
const walletRouter = require("./wallet")
const settingsRouter = require("./panel/setting");
const helperRouter = require("./helper");
const employeeRouter = require("./employee")



router.use("/auth", authRouter);
router.use("/booking",bookingRouter);
router.use("/rental",rentalRouter);
router.use("/panel/booking", panelBookingRouter);
router.use("/panel/esim", esimRouter);
router.use("/panel/settings", settingsRouter);

router.use("/hotels", hotelRouter)
router.use("/wallet", walletRouter)
router.use('/panel/dashboard', dashboardRouter)
router.use("/helper",helperRouter);
router.use("/employee", employeeRouter)


module.exports = router
