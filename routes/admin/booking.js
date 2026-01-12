const express = require("express");
const router = express.Router();
const multer = require("multer");
const bookingController = require("../../controllers/admin/booking.controller");

router.post("/all-bookings-with-agents",bookingController.getAllBookingsWithAgents);
// router.post("/booking-summary-with-agents",bookingController.bookingSummaryWithAgents);
// router.post("/booking-summary-with-city",bookingController.bookingSummaryWithCity);
router.get("/dashboard-stats", bookingController.dashboardStats);
// router.post("/export-bookings", bookingController.ExportBookingList);
router.get("/agents-list", bookingController.getAgentsList);
router.get("/employees-list", bookingController.getEmployeesList);
// router.post("/save-booking-note-details",multer().fields([{ name: "images", maxCount: 10 }]), bookingController.saveBookingNote);
// router.post("/get-booking-notes-list", bookingController.getBookingNotesList);
// router.get("/vehicle-list", bookingController.getVehicleList);
// router.get("/location-search", bookingController.locationSearch);
// router.get("/location-search-google", bookingController.locationSearchGoogle);
// router.get("/location-coordinates", bookingController.locationCoordinatesGoogle);
// router.get("/rental-cities", bookingController.getCities);
// router.post("/create-booking", bookingController.createBooking);
router.post("/get-booking-details", bookingController.getBookingDetails);
router.post("/all-bookings-with-employees",bookingController.getAllBookingsWithEmployees )
// router.post("/update-booking-details", bookingController.updateBooking);
// router.get("/get-active-operator-list",bookingController.getActiveOperatorList);
// router.post("/agent-bookings", bookingController.getBookingsByAgentId); 
// router.post("/update-booking-status", bookingController.updateBookingStatus);
// router.post("/booking-cancellation-charges",bookingController.bookingCancellationCharges);
// router.post("/make-booking-paymnet", bookingController.updateBookingPayment);
// router.post("/invoice-booking-list", bookingController.getAllInvoiceBookings);
// router.post("/generate-invoice", bookingController.generateInvoice);
// router.post("/create-custom-booking", bookingController.createCustomBooking);
// router.post("/custom-booking-list", bookingController.getAllCustomBookings);
// router.post("/custom-booking-details",bookingController.getCustomBookingDetails);
// router.post("/assign-esim-booking", bookingController.assignEsimBooking);
// router.post("/update-amendment-request",bookingController.updateTransferAmendmentRequest);

module.exports = router;
