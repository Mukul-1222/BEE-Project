const bcrypt = require("bcryptjs");

const User = require("../models/User");
const { generateToken } = require("../utils/jwt");

/**
 * Register a new customer or business user.
 *
 * ADMIN accounts are intentionally not allowed
 * through the public registration flow.
 */
const registerUser = async ({
  name,
  email,
  phone,
  password,
  role = "CUSTOMER",
}) => {
  // Public registration can only create these roles.
  if (!["CUSTOMER", "BUSINESS"].includes(role)) {
    const error = new Error("Invalid registration role");
    error.statusCode = 400;
    throw error;
  }

  const normalizedEmail = email.trim().toLowerCase();

  // Check whether an account already exists.
  const existingUser = await User.findOne({
    email: normalizedEmail,
  });

  if (existingUser) {
    const error = new Error("An account with this email already exists");
    error.statusCode = 409;
    throw error;
  }

  // Hash the password before storing it.
  const saltRounds = 12;

  const hashedPassword = await bcrypt.hash(password, saltRounds);

  // Create the user.
  const user = await User.create({
    name,
    email: normalizedEmail,
    phone,
    password: hashedPassword,
    role,
    verificationStatus: role === 'BUSINESS' ? 'pending' : 'not_required',
  });

  // Generate JWT after successful registration.
  const token = generateToken(user);

  return {
    user: user.toJSON(),
    token,
  };
};

/**
 * Authenticate an existing user.
 */
const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();

  /*
   * password has select:false in the User schema,
   * so we explicitly request it here.
   */
  const user = await User.findOne({
    email: normalizedEmail,
  }).select("+password");

  if (!user) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  // Prevent inactive accounts from logging in.
  if (!user.isActive) {
    const error = new Error("This account has been deactivated");
    error.statusCode = 403;
    throw error;
  }

  // Google-only accounts do not have a local password hash.
  if (!user.password) {
    const error = new Error("This account uses Google sign-in. Please continue with Google.");
    error.statusCode = 401;
    throw error;
  }

  // Compare the supplied password with the bcrypt hash.
  const passwordMatches = await bcrypt.compare(
    password,
    user.password
  );

  if (!passwordMatches) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  // Record the latest successful login.
  user.lastLogin = new Date();
  await user.save();

  // Generate authentication token.
  const token = generateToken(user);

  return {
    user: user.toJSON(),
    token,
  };
};

module.exports = {
  registerUser,
  loginUser,
};