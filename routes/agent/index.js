const express = require("express");
const router = express.Router();
const authRouter = require("./auth");
const bookingRouter = require("./booking");
const rentalRouter = require("./rental")
const panelBookingRouter = require("./panel/booking");
const esimRouter =  require("./panel/esim");

const hotelRouter = require("./hotel");


router.use("/auth", authRouter);
router.use("/booking",bookingRouter);
router.use("/rental",rentalRouter);
router.use("/panel/booking", panelBookingRouter);
router.use("/panel/esim", esimRouter);

router.use("/hotels", hotelRouter)


module.exports = router
