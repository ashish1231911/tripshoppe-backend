const express = require("express");
const router = express.Router();

const pricingController = require("../../controllers/admin/priciing.controller");

router.get("/get-city-list", pricingController.PricingCityList)



module.exports = router;