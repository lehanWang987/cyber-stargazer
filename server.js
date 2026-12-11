
const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());

app.use(express.json());

const API_KEY = process.env.SOLAR_API_KEY;


// ========================================
// Astronomy API endpoint
// ========================================

app.post("/api/positions", async (req, res) => {

  try {

    const {

      lat,
      lon,
      elev = 0,
      datetime,
      zone = 0

    } = req.body;

    // Validate parameters

    if (

      !Number.isFinite(Number(lat)) ||

      !Number.isFinite(Number(lon)) ||

      Number(lat) < -90 ||

      Number(lat) > 90 ||

      Number(lon) < -180 ||

      Number(lon) > 180 ||

      !datetime

    ) {

      return res.status(400).json({

        error: "Invalid observer parameters."

      });

    }

    if (!API_KEY) {

      return res.status(500).json({

        error: "API key not configured."

      });

    }

    // Construct API URL

    const params = new URLSearchParams({

      lat: String(lat),

      lon: String(lon),

      elev: String(elev),

      datetime: String(datetime),

      zone: String(zone)

    });

    const apiURL =

      "https://api.le-systeme-solaire.net/rest/positions?" +

      params.toString();


    // Call Solar System API

    const apiResponse = await fetch(

      apiURL,

      {

        method: "GET",

        headers: {

          "Authorization": `Bearer ${API_KEY}`,

          "Accept": "application/json"

        }

      }

    );

    const responseText =
      await apiResponse.text();

    if (!apiResponse.ok) {

      console.error(

        "Solar API status:",

        apiResponse.status,

        responseText

      );

      return res.status(apiResponse.status).json({

        error: "Solar API request failed."

      });

    }

    const data = JSON.parse(responseText);

    console.log(
      "Astronomy data successfully retrieved."
    );

    // Return data to p5.js

    res.json(data);

  } catch (error) {

    console.error(
      "Backend error:",
      error
    );

    res.status(500).json({

      error: "Internal server error."

    });

  }

});


// ========================================
// Start server
// ========================================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {

  console.log(
    `Server running on port ${PORT}`
  );

});
