const validateRegister = (req, res, next) => {
  const {
    name,
    email,
    phone,
    password,
    role,
  } = req.body;

  // Required fields
  if (!name || !email || !password) {
    return res.status(400).json({
      success: false,
      message: "Name, email, and password are required",
    });
  }

  // Name validation
  if (typeof name !== "string" || name.trim().length < 2) {
    return res.status(400).json({
      success: false,
      message: "Name must be at least 2 characters",
    });
  }

  // Email validation
  if (typeof email !== "string") {
    return res.status(400).json({
      success: false,
      message: "Email must be a valid string",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(normalizedEmail)) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid email address",
    });
  }

  // Password validation
  if (typeof password !== "string" || password.length < 8) {
    return res.status(400).json({
      success: false,
      message: "Password must be at least 8 characters",
    });
  }

  // Role validation
  if (
    role !== undefined &&
    !["CUSTOMER", "BUSINESS"].includes(role)
  ) {
    return res.status(400).json({
      success: false,
      message: "Registration role must be CUSTOMER or BUSINESS",
    });
  }

  // Optional phone validation
  if (
    phone !== undefined &&
    phone !== null &&
    typeof phone !== "string"
  ) {
    return res.status(400).json({
      success: false,
      message: "Phone number must be a string",
    });
  }

  // Store normalized email for the controller/service.
  req.body.email = normalizedEmail;

  // Remove accidental surrounding whitespace from name.
  req.body.name = name.trim();

  // Continue to the controller.
  next();
};


const validateLogin = (req, res, next) => {
  const {
    email,
    password,
  } = req.body;

  // Required fields
  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: "Email and password are required",
    });
  }

  // Email validation
  if (typeof email !== "string") {
    return res.status(400).json({
      success: false,
      message: "Email must be a valid string",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(normalizedEmail)) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid email address",
    });
  }

  // Password type validation
  if (typeof password !== "string") {
    return res.status(400).json({
      success: false,
      message: "Password must be a valid string",
    });
  }

  // Store normalized email.
  req.body.email = normalizedEmail;

  next();
};


module.exports = {
  validateRegister,
  validateLogin,
};