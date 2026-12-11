
import express from "express";
import cors from "cors";

const app = express();

app.use(express.json());

// ========================================
// 1. CORS
// ========================================

// 替换成自己的 p5.js 网站地址
app.use(cors({
  origin: [
    "https://https://editor.p5js.org/wang.lehan/sketches/ool_JI2cj",
    "http://localhost:8000"
  ]
}));

const PORT = process.env.PORT || 10000;

// ========================================
// 2. API Key
// ========================================

// 在 Render Environment 中添加：
// SOLAR_API_KEY = 你的真实 API Key

const API_KEY = process.env.SOLAR_API_KEY;

// ========================================
// 3. DMS to Decimal Degrees
// ========================================

function dmsToDecimal(dms) {

  if (typeof dms === "number") {
    return dms;
  }

  const match = String(dms).match(
    /(-?\d+(?:\.\d+)?)\s*[°º]?\s*(\d+(?:\.\d+)?)?\s*['′]?\s*(\d+(?:\.\d+)?)?\s*["″]?\s*([NSEW])?/i
  );

  if (!match) {
    throw new Error("Invalid DMS: " + dms);
  }

  const degrees = Number(match[1]);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);

  let result =
    Math.abs(degrees) +
    minutes / 60 +
    seconds / 3600;

  const direction = (match[4] || "").toUpperCase();

  if (
    degrees < 0 ||
    direction === "S" ||
    direction === "W"
  ) {
    result *= -1;
  }

  return result;
}

// ========================================
// 4. Astronomy API endpoint
// ========================================

app.post("/api/sky", async (req, res) => {

  try {

    const { lat, lon, elev = 0 } = req.body;

    // Validate coordinates

    if (
      !Number.isFinite(Number(lat)) ||
      !Number.isFinite(Number(lon)) ||
      Number(lat) < -90 ||
      Number(lat) > 90 ||
      Number(lon) < -180 ||
      Number(lon) > 180
    ) {

      return res.status(400).json({
        error: "Invalid coordinates"
      });

    }

    if (!API_KEY) {

      return res.status(500).json({
        error: "Missing API key"
      });

    }

    // Current UTC time

    const datetime = new Date()
      .toISOString()
      .slice(0, 19);

    const params = new URLSearchParams({

      lat: String(lat),

      lon: String(lon),

      elev: String(elev),

      datetime: datetime,

      zone: "0"

    });

    const apiURL =
      "https://api.le-systeme-solaire.net/rest/positions?" +
      params.toString();

    // Request astronomy data

    const response = await fetch(apiURL, {

      headers: {

        "Authorization": `Bearer ${API_KEY}`,

        "Accept": "application/json"

      }

    });

    if (!response.ok) {

      const errorText = await response.text();

      console.error(errorText);

      return res.status(502).json({
        error: "Astronomy API failed",
        status: response.status
      });

    }

    const rawData = await response.json();

    // ====================================
    // 5. Extract positions
    // ====================================

    // 先检查实际 API 响应结构。
    // 如果实际数组字段不是 positions，
    // 请根据官方响应修改这里。

    const positions =
      Array.isArray(rawData)
        ? rawData
        : rawData.positions || rawData.data || [];

    const celestialBodies = positions.map(body => ({

      name: body.name,

      azimuth: dmsToDecimal(body.az),

      altitude: dmsToDecimal(body.alt),

      rightAscension: body.ra,

      declination: body.dec

    }));

    // ====================================
    // 6. Return data to p5.js
    // ====================================

    res.json({

      success: true,

      observer: {

        latitude: Number(lat),

        longitude: Number(lon),

        elevation: Number(elev)

      },

      datetimeUTC: datetime,

      bodies: celestialBodies

    });

  } catch (error) {

    console.error(error);

    res.status(500).json({

      error: error.message

    });

  }

});

// ========================================
// 7. Start server
// ========================================

app.listen(PORT, "0.0.0.0", () => {

  console.log(`Server running on port ${PORT}`);

});
