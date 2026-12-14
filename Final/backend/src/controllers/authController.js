const {
  registerUser,
  loginUser,
} = require("../services/authService");

/**
 * POST /api/auth/register
 */
const register = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      role,
    } = req.body;

    const result = await registerUser({
      name,
      email,
      phone,
      password,
      role,
    });

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: result,
    });
  } catch (error) {
    console.error("Registration error:", error.message);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Registration failed",
    });
  }
};

/**
 * POST /api/auth/login
 */
const login = async (req, res) => {
  try {
    const {
      email,
      password,
    } = req.body;

    const result = await loginUser({
      email,
      password,
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: result,
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Login failed",
    });
  }
};

/**
 * GET /api/auth/me
 *
 * Protected route.
 * Requires a valid JWT.
 */
const getCurrentUser = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Authenticated user retrieved successfully",
    data: {
      user: req.user.toJSON(),
    },
  });
};


/** Update basic account/business profile fields for the signed-in user. */
const updateProfile = async (req, res) => {
  try {
    const allowed = ['name', 'phone', 'businessName', 'gstNumber', 'panNumber', 'businessCategory', 'businessAddress', 'verificationStatus'];
    if (req.user.role !== 'BUSINESS' && allowed.some(k => ['businessName', 'gstNumber', 'panNumber', 'businessCategory', 'businessAddress', 'verificationStatus'].includes(k) && req.body[k] !== undefined)) {
      return res.status(403).json({ success: false, message: 'Only business accounts can update business verification details.' });
    }
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        const value = String(req.body[key]).trim();
        if (value.length > (key === 'businessAddress' ? 300 : key === 'name' ? 100 : 150)) return res.status(400).json({ success: false, message: `${key} is too long.` });
        req.user[key] = value;
      }
    }
    if (req.user.role === 'BUSINESS' && req.body.verificationStatus !== undefined && !['pending', 'submitted'].includes(req.body.verificationStatus)) {
      return res.status(400).json({ success: false, message: 'A business can submit verification details, but only an admin can approve or reject them.' });
    }
    if (req.user.role === 'BUSINESS' && req.body.verificationStatus === 'submitted') {
      req.user.isVerified = false;
    }
    await req.user.save();
    return res.json({ success: true, message: 'Profile updated.', data: { user: req.user.toJSON() } });
  } catch (error) { return res.status(400).json({ success: false, message: error.message || 'Profile could not be updated.' }); }
};

module.exports = {
  register,
  login,
  getCurrentUser,
  updateProfile,
};