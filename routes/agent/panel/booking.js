var express = require("express");
var router = express.Router();
const bookingController = require("../../../controllers/agent/panel/booking.controller");
const {authMiddleware} = require("../../../middlewares/userAuthMiddleware")

router.get("/fetch-popular-airports",authMiddleware, bookingController.fetchPopularAirports);
router.get("/fetch-popular-cities",authMiddleware, bookingController.fetchPopularCities);
router.post("/fetch-booking-addons",authMiddleware, bookingController.fetchBookingAddons);
router.post("/create-booking",authMiddleware, bookingController.createBooking);
router.post("/payment-checkout",authMiddleware, bookingController.PaymentCheckout);
// router.post("/verify-payment",authMiddleware, bookingController.confirmPayment);
router.post("/update-booking-payment", authMiddleware, bookingController.updateBookingPayment);
router.post("/details",authMiddleware, bookingController.bookingDetails);
router.post("/booking-list",authMiddleware, bookingController.bookingList);
router.post("/applyCoupon",authMiddleware, bookingController.applyCoupon);
router.post("/voucher-details",authMiddleware, bookingController.voucherDetails);



module.exports = router;
