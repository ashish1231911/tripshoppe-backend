const express = require('express');
const router = express.Router();

const hotelController  = require('../../controllers/agent/hotel.controller'); 
const {authMiddleware} = require("../../middlewares/userAuthMiddleware")


router.get("/locations",authMiddleware,hotelController.destinationSearch);
router.post('/search',authMiddleware, hotelController.hotelListing);
router.get('/price-updates/stream/:search_key', hotelController.streamPriceUpdates);
router.post('/search/paginate', authMiddleware, hotelController.getPaginatedHotels);
router.post("/details",authMiddleware,hotelController.hotelDetails);
router.post("/getcancellation-policy",authMiddleware,hotelController.getCancellationPolicy);
router.post("/pre-booking",authMiddleware,hotelController.preBooking);
router.post("/create-payment",authMiddleware,hotelController.createPayment);
router.post("/get-payment-session",authMiddleware,hotelController.getPaymentSession);
router.post("/make-payment",authMiddleware,hotelController.makePayment);
router.put("/:booking_id",authMiddleware,hotelController.updateHotelBooking);
router.post("/get-booking",authMiddleware,hotelController.gethotelBooking);
router.post("/calculate-refund",authMiddleware,hotelController.cancelBookingDeduction)
router.post("/cancel-booking",authMiddleware,hotelController.cancelBooking);
router.post("/booking-cancellation-policy",authMiddleware,hotelController.gethotelBookingCancellationPolicy);
router.post("/hold-booking",authMiddleware,hotelController.holdBooking);
router.post("/get-featuredtrendingpopular",authMiddleware, hotelController.getFeaturedTrendingPopular);
router.post("/hotel-session-search",authMiddleware,hotelController.sessionHotelSearch);
router.post("/find-session-hotel",authMiddleware,hotelController.getHotelFromSession);
router.post("/search-session-hotel-price",authMiddleware,hotelController.getSessionHotelPricing);
router.post("/rooms",authMiddleware,hotelController.rooms)
module.exports = router;
