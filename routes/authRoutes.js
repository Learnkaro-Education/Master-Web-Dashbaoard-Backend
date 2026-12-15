const express = require("express");
const rateLimit = require("express-rate-limit");

const router = express.Router();

const authController = require("../controllers/authController");
const authenticateUser = require("../middleware/authenticateUser");

const sendOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many OTP requests. Try again later.",
  },
});

const verifyOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many verification attempts. Try again later.",
  },
});

router.post("/send-otp", sendOtpLimiter, authController.sendOTP);
router.post("/verify-otp", verifyOtpLimiter, authController.verifyOTP);
router.get("/me", authenticateUser, authController.getMe);
router.post("/logout", authenticateUser, authController.logout);

module.exports = router;