const express = require("express");
const router = express.Router();
const hotelController = require("../../controllers/admin/hotel.controller");


router.post("/hotel-booking-list",hotelController.getHotelBookingList);
router.post( "/hotel-list",hotelController.getHotelList);
router.post( "/city-list",hotelController.getHotelCityList);
router.post( "/hotel-booking-details",hotelController.getHotelBookingDetails);
// router.post("/update-hotel-booking-details", hotelController)

module.exports =  router;