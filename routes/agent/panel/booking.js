var express = require("express");
var router = express.Router();
const bookingController = require("../../../controllers/agent/panel/booking.controller");
const {authMiddleware} = require("../../../middlewares/userAuthMiddleware")

router.get("/fetch-popular-airports",authMiddleware, bookingController.fetchPopularAirports);
router.get("/fetch-popular-cities",authMiddleware, bookingController.fetchPopularCities);
router.post("/fetch-booking-addons",authMiddleware, bookingController.fetchBookingAddons);
router.post("/create-booking",authMiddleware, bookingController.createBooking);
router.post("/payment-checkout",authMiddleware, bookingController.PaymentCheckout);
router.post("/verify-payment",authMiddleware, bookingController.confirmPayment);



module.exports = router;
