
const express = require("express");
const path = require("path");

const app = express();

app.use(express.json());

// ========================================
// Host p5.js frontend
// ========================================

app.use(
  express.static(
    path.join(__dirname, "public")
  )
);

// ========================================
// CORS CONFIGURATION
// ========================================

// const corsOptions = {

//   // Allow local testing and deployed frontend
//   origin: function (origin, callback) {

//     // Allow requests without Origin, such as curl
//     if (!origin) {
//       return callback(null, true);
//     }

//     // Allow null Origin for local file testing
//     // This is for temporary development only
//     if (origin === "null") {
//       return callback(null, true);
//     }

//     // Replace with your actual deployed frontend domain
//     const allowedOrigins = [
//       "https://cyber-stargazer.onrender.com"
//     ];

//     if (allowedOrigins.includes(origin)) {
//       return callback(null, true);
//     }

//     return callback(
//       new Error("Origin not allowed by CORS: " + origin)
//     );

//   },

//   methods: [
//     "GET",
//     "POST",
//     "OPTIONS"
//   ],

//   allowedHeaders: [
//     "Content-Type",
//     "Authorization"
//   ],

//   optionsSuccessStatus: 204,

//   maxAge: 600

// };

// Apply CORS before routes

// app.use(cors(corsOptions));

// Explicitly handle preflight requests

app.get("/positions", async (req, res) => {

  try {

    const {
      lat,
      lon,
      elev,
      datetime,
      zone
    } = req.query;

    // 在这里沿用你原来已经成功的
    // Solar System API 请求代码。

    // 最后返回天体数据：
    // res.json(data);

  } catch (error) {

    console.error(error);

    res.status(500).json({
      error: "Astronomy API request failed."
    });

  }

});

const PORT = process.env.PORT || 10000;

app.listen(PORT, "0.0.0.0", () => {

  console.log(
    `Server running on port ${PORT}`
  );

});

// Parse JSON

app.use(express.json());
