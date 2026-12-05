const express = require("express");
const cors = require("cors");

const app = express();

// 暂时允许 p5.js 网页编辑器跨域访问
app.use(cors());

app.use(express.json());

const express = require("express");

const app = express();

app.use(express.json());

// 从 Render 环境变量读取 API Key
const API_TOKEN = process.env.SOLAR_API_TOKEN;

// 接收 p5.js 的请求
app.get("/positions", async (req, res) => {

  try {

    const { lat, lon, elev, datetime, zone } = req.query;

    if (!lat || !lon || !datetime) {
      return res.status(400).json({
        error: "Missing parameters"
      });
    }

    if (!API_TOKEN) {
      return res.status(500).json({
        error: "API token is not configured"
      });
    }

    const url = new URL(
      "https://api.le-systeme-solaire.net/rest/positions"
    );

    url.search = new URLSearchParams({
      lat,
      lon,
      elev: elev || "0",
      datetime,
      zone: zone || "0"
    }).toString();

    const response = await fetch(url, {
      headers: {
        "Authorization": `Bearer ${API_TOKEN}`
      }
    });

    const data = await response.json();

    res.status(response.status).json(data);

  } catch (error) {

    console.error(error);

    res.status(500).json({
      error: "Request failed"
    });

  }

});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("Server started on port " + PORT);
});
