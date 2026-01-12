const express = require('express');
const router = express.Router();

const helperController  = require('../../controllers/agent/helper.controller'); 

router.get("/city-search",helperController.city_search);
router.get("/currency-list",helperController.getCurrencyCodes);
module.exports = router;
