require("dotenv").config();

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

const connectDatabase = require("../config/database");
const User = require("../models/User");

const createAdmin = async () => {
  try {
    // Validate required admin configuration.
    if (!process.env.ADMIN_NAME) {
      throw new Error("ADMIN_NAME is not configured in .env");
    }

    if (!process.env.ADMIN_EMAIL) {
      throw new Error("ADMIN_EMAIL is not configured in .env");
    }

    if (!process.env.ADMIN_PASSWORD) {
      throw new Error("ADMIN_PASSWORD is not configured in .env");
    }

    if (process.env.ADMIN_PASSWORD.length < 8) {
      throw new Error("ADMIN_PASSWORD must be at least 8 characters");
    }

    // Connect to TradeHub database.
    await connectDatabase();

    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();

    // Check whether an account already exists.
    let user = await User.findOne({ email });

    if (user) {
      // Promote the existing account to ADMIN.
      user.role = "ADMIN";
      user.isVerified = true;
      user.isActive = true;

      await user.save();

      console.log("Existing user promoted to ADMIN successfully.");
      console.log(`Admin email: ${email}`);
    } else {
      // Hash the admin password before storing it.
      const hashedPassword = await bcrypt.hash(
        process.env.ADMIN_PASSWORD,
        12
      );

      // Create a new admin account.
      user = await User.create({
        name: process.env.ADMIN_NAME.trim(),
        email,
        password: hashedPassword,
        role: "ADMIN",
        isVerified: true,
        isActive: true,
      });

      console.log("Admin account created successfully.");
      console.log(`Admin email: ${email}`);
    }
  } catch (error) {
    console.error("Admin setup failed:");
    console.error(error.message);

    process.exitCode = 1;
  } finally {
    // Close the MongoDB connection after the script finishes.
    await mongoose.connection.close();
  }
};

createAdmin();