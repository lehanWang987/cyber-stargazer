
const express = require("express");
const cors = require("cors");

const app = express();

// ========================================
// CORS CONFIGURATION
// ========================================

const corsOptions = {

  // Allow local testing and deployed frontend
  origin: function (origin, callback) {

    // Allow requests without Origin, such as curl
    if (!origin) {
      return callback(null, true);
    }

    // Allow null Origin for local file testing
    // This is for temporary development only
    if (origin === "null") {
      return callback(null, true);
    }

    // Replace with your actual deployed frontend domain
    const allowedOrigins = [
      "https://cyber-stargazer.onrender.com"
    ];

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(
      new Error("Origin not allowed by CORS: " + origin)
    );

  },

  methods: [
    "GET",
    "POST",
    "OPTIONS"
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization"
  ],

  optionsSuccessStatus: 204,

  maxAge: 600

};

// Apply CORS before routes

app.use(cors(corsOptions));

// Explicitly handle preflight requests

app.options(
  "/api/positions",
  cors(corsOptions)
);

// Parse JSON

app.use(express.json());
