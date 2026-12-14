const mongoose = require("mongoose");

const businessSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Business owner is required"],
      unique: true,
      index: true,
    },

    businessName: {
      type: String,
      required: [true, "Business name is required"],
      trim: true,
      minlength: [2, "Business name must be at least 2 characters"],
      maxlength: [150, "Business name cannot exceed 150 characters"],
    },

    logo: {
      type: String,
      default: null,
    },

    banner: {
      type: String,
      default: null,
    },

    description: {
      type: String,
      trim: true,
      maxlength: [2000, "Business description cannot exceed 2000 characters"],
      default: "",
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
      index: true,
    },

    contact: {
      email: {
        type: String,
        trim: true,
        lowercase: true,
        maxlength: 150,
      },

      phone: {
        type: String,
        trim: true,
        maxlength: 20,
      },

      website: {
        type: String,
        trim: true,
        maxlength: 500,
      },
    },

    address: {
      addressLine: {
        type: String,
        trim: true,
        maxlength: 250,
      },

      city: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      state: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      postalCode: {
        type: String,
        trim: true,
        maxlength: 20,
      },

      country: {
        type: String,
        trim: true,
        default: "India",
        maxlength: 100,
      },
    },

    verificationStatus: {
      type: String,
      enum: {
        values: ["PENDING", "VERIFIED", "REJECTED", "SUSPENDED"],
        message: "Invalid verification status",
      },
      default: "PENDING",
      index: true,
    },

    verificationDetails: {
      submittedAt: {
        type: Date,
        default: null,
      },

      verifiedAt: {
        type: Date,
        default: null,
      },

      rejectedAt: {
        type: Date,
        default: null,
      },

      rejectionReason: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: null,
      },
    },

    rating: {
      average: {
        type: Number,
        default: 0,
        min: 0,
        max: 5,
      },

      count: {
        type: Number,
        default: 0,
        min: 0,
      },
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

const Business = mongoose.model("Business", businessSchema);

module.exports = Business;