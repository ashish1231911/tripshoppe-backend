const express = require("express");
const router = express.Router();


const currencyController = require("../../controllers/admin/currencies.controller");


router.post("/list",currencyController.listCurrencies);
router.post("/save",currencyController.saveCurrency);
router.post("/get-currency",currencyController.getCurrency);
router.post('/refresh-exchange-rates',currencyController.updateExchangeRates);
router.get("/get-codes",currencyController.getCurrencyCodes);
module.exports = router;