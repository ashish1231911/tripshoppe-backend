const express = require("express");
const router = express.Router();

const bookingController = require("../../controllers/agent/booking.controller");
const {authMiddleware} = require("../../middlewares/userAuthMiddleware")

router.get("/location-search-google",authMiddleware, bookingController.locationSearchGoogle);
router.get("/location-coordinates",authMiddleware, bookingController.locationCoordinatesGoogle);
router.post("/get-quotes",authMiddleware, bookingController.getQuotes);
router.get("/get-quotes/:quote_id",authMiddleware, bookingController.getQuotesById);
router.get("/get-quote/:quote_id/:child_id",authMiddleware, bookingController.getQuote);
router.post("/get-quoteById", authMiddleware, bookingController.getQuotesById);
router.post("/create-booking",authMiddleware, bookingController.createBooking);
// router.post("/get-booking", bookingController.getBookingDetails);
// router.post("/booking-list", bookingController.bookingList);
// router.post("/get-cancellation-details",bookingController.getCancellationDetails);
// router.post("/get-activity-cancellation-details",bookingController.getActivtyCancellationDetails);
router.post("/cancel-booking",authMiddleware, bookingController.cancelBooking);
router.put("/amendment-booking",authMiddleware,  bookingController.amendmentRequest);
// router.post("/amendment-request",bookingController.amendmentRequest);
// router.post("/update-amendment-status",bookingController.updateAmendmentStatus);

module.exports = router;
