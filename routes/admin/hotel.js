const express = require("express");
const router = express.Router();
const hotelController = require("../../controllers/admin/hotel.controller");


router.post("/hotel-booking-list",hotelController.getHotelBookingList);
router.post("/hotel-booking-list-admin",hotelController.getHotelBookingListForAdmin);
router.post( "/hotel-list",hotelController.getHotelList);
router.post( "/city-list",hotelController.getHotelCityList);
router.post( "/hotel-booking-details",hotelController.getHotelBookingDetails);
router.post("/update-hotel-booking-details", hotelController.updateHotelBookingDetails)
router.post( "/hotel-details",hotelController.getHotelDetails);
router.post( "/get-city-localities",hotelController.getCityLocalities);
router.post("/add-locality",hotelController.addLocality);

router.post( "/filtered-cities",hotelController.getFilteredHotelCities);

router.post("/update-hotel-basic-info",hotelController.updateHotelBasicInfo)
router.post("/update-hotel-description",hotelController.updateHotelDescription)
router.post("/update-hotel-facilities",hotelController.updateHotelFacilities)
router.post("/update-hotel-more-info",hotelController.updateHotelMoreInfo)
router.post("/update-hotel-price",hotelController.updateHotelPrice)
router.post("/update-hotel-locality",hotelController.updateHotelLocality)
router.post("/hotel-provider-booking-confirmation",hotelController.providerBookingConfirmation);
module.exports =  router;