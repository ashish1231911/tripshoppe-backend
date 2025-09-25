const express = require('express');
const rentalController = require("../../controllers/agent/rental.controller");

const router = express.Router();

const {authMiddleware}  = require("../../middlewares/userAuthMiddleware")
 

router.get('/getCities',authMiddleware, rentalController.getCities);
router.post('/getRentals',authMiddleware, rentalController.getRentals)


module.exports = router