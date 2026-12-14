const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [100, "Name cannot exceed 100 characters"],
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [150, "Email cannot exceed 150 characters"],
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please provide a valid email address",
      ],
    },

    phone: {
      type: String,
      trim: true,
      maxlength: [20, "Phone number cannot exceed 20 characters"],
    },

    password: {
      type: String,
      required: function () { return !this.googleSubject; },
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },

    googleSubject: {
      type: String,
      default: null,
      select: false,
    },

    role: {
      type: String,
      enum: {
        values: ["CUSTOMER", "BUSINESS", "ADMIN"],
        message: "Invalid user role",
      },
      default: "CUSTOMER",
    },

    profileImage: {
      type: String,
      default: null,
    },

    businessName: { type: String, trim: true, maxlength: 150, default: '' },
    gstNumber: { type: String, trim: true, maxlength: 30, default: '' },
    panNumber: { type: String, trim: true, maxlength: 20, default: '' },
    businessCategory: { type: String, trim: true, maxlength: 100, default: '' },
    businessAddress: { type: String, trim: true, maxlength: 300, default: '' },
    verificationStatus: { type: String, enum: ['not_required', 'pending', 'submitted', 'verified', 'rejected'], default: 'not_required' },
    verificationNotes: { type: String, trim: true, maxlength: 1000, default: '' },

    preferences: {
      theme: {
        type: String,
        enum: ["LIGHT", "DARK", "SYSTEM"],
        default: "SYSTEM",
      },

      accentColor: {
        type: String,
        default: "BLUE",
      },

      language: {
        type: String,
        default: "en",
      },

      currency: {
        type: String,
        default: "INR",
      },

      density: {
        type: String,
        enum: ["COMPACT", "COMFORTABLE"],
        default: "COMFORTABLE",
      },

      accessibility: {
        reducedMotion: {
          type: Boolean,
          default: false,
        },

        highContrast: {
          type: Boolean,
          default: false,
        },
      },
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    lastLogin: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

/*
 * Remove sensitive fields when converting
 * a user document to JSON.
 */
userSchema.methods.toJSON = function () {
  const user = this.toObject();

  delete user.password;
  delete user.googleSubject;

  return user;
};

const User = mongoose.model("User", userSchema);

module.exports = User;