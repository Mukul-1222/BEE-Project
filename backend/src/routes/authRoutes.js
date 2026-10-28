const express = require("express");

const {
  register,
  login,
  getCurrentUser,
  updateProfile,
} = require("../controllers/authController");
const { verifyGoogleCredential } = require("../controllers/integrationsController");

const authenticate = require("../middleware/authMiddleware");

const {
  validateRegister,
  validateLogin,
} = require("../validators/authValidator");

const router = express.Router();

// Public authentication routes
router.post(
  "/register",
  validateRegister,
  register
);

router.post(
  "/login",
  validateLogin,
  login
);

router.post("/google", verifyGoogleCredential);

// Protected authentication route
router.get(
  "/me",
  authenticate,
  getCurrentUser
);

router.patch("/profile", authenticate, updateProfile);

module.exports = router;