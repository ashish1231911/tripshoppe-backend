const express = require('express');
const router = express.Router();
const authController = require("../../controllers/agent/auth.controller");
const { authMiddleware } = require('../../middlewares/userAuthMiddleware');



router.post("/register", authController.register);
router.post("/verify-otp", authController.verifyOTP);
router.post("/verify-otp-login", authController.verifyLoginOtp)
router.post("/login", authController.login)
router.get("/logout", authController.signOut)



// router.post("register-verification", authController.registerOTP);
router.post("/resend-otp", authController.resendOTP);

// router.get("/user-details", AgentAuthMiddleware, authController.userDetails);
router.post("/forgot-password-verify", authController.forgotPasswordSendOTP);
router.post("/verify-password-otp", authController.verifyPasswordOTP);
router.post("/reset-password", authController.resetPassword);


router.get("/user-profile", authMiddleware, authController.getUserprofile)


module.exports = router;