const experss = require("express");
const router = experss.Router();


const esimController = require("../../../controllers/agent/panel/esim.controller");
const {authMiddleware} = require("../../../middlewares/userAuthMiddleware")

router.get("/popular-destinations",authMiddleware, esimController.getPopularDestinations);
router.get("/regions",authMiddleware, esimController.getRegionsWithStartingPrice);
router.get("/plans/:type/:code",authMiddleware,esimController.getPlansforCountry);
router.get("/search", authMiddleware,esimController.searchEsim);
router.get("/booking-checkout",authMiddleware, esimController.bookingCheckout);
router.post("/create-booking",authMiddleware, esimController.createBooking);

module.exports = router;