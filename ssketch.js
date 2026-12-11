
/* ========================================
   1. GLOBAL VARIABLES
======================================== */

// ZIP Code interface

let zipInput;
let searchButton;
let resultText;

// Arduino sensor values

let sensorAzimuth = 0;
let sensorAltitude = 0;

let serialPort;
let serialReader;
let serialConnected = false;

// Simulation mode

let simulationMode = true;

let azimuthSlider;
let altitudeSlider;
let simulationButton;

// Astronomy data

let celestialBodies = [];

let astronomyDataReady = false;

// Observer location

let observerLatitude = 0;
let observerLongitude = 0;

let observerReady = false;

let currentZip = "";

// Render backend

const RENDER_URL =
  "https://cyber-stargazer.onrender.com";

// API refresh interval

const API_REFRESH_INTERVAL = 15 * 60 * 1000;

let astronomyRefreshTimer = null;

let apiRequestInProgress = false;

let lastApiRequestTime = null;
let nextApiRequestTime = null;

// Matching thresholds

const ENTER_THRESHOLD = 10;
const EXIT_THRESHOLD = 13;

// Celestial states

let celestialStates = {};

// Visual effects

let activeEffects = [];


/* ========================================
   2. SETUP
======================================== */

function setup() {

  createCanvas(650, 600);

  background(10, 10, 25);

  // ZIP Code input

  zipInput = createInput("");

  zipInput.position(30, 320);

  zipInput.size(180);

  zipInput.attribute(
    "placeholder",
    "Enter US ZIP Code"
  );

  searchButton = createButton("Search ZIP");

  searchButton.position(220, 320);

  searchButton.mousePressed(searchZip);

  resultText = createP(
    "Enter a ZIP Code to begin."
  );

  resultText.position(30, 350);

  // Arduino connection

  let connectButton = createButton(
    "Connect Arduino"
  );

  connectButton.position(30, 410);

  connectButton.mousePressed(connectArduino);

  // Simulation controls

  simulationButton = createButton(
    "Switch to Arduino"
  );

  simulationButton.position(170, 410);

  simulationButton.mousePressed(() => {

    simulationMode = !simulationMode;

    simulationButton.html(
      simulationMode
        ? "Switch to Arduino"
        : "Switch to Simulation"
    );

  });

  // Simulated azimuth

  azimuthSlider = createSlider(
    0, 359, 0, 1
  );

  azimuthSlider.position(30, 465);

  azimuthSlider.size(250);

  // Simulated altitude

  altitudeSlider = createSlider(
    -90, 90, 0, 1
  );

  altitudeSlider.position(30, 510);

  altitudeSlider.size(250);

}


/* ========================================
   3. MAIN DRAW LOOP
======================================== */

function draw() {

  background(10, 10, 25);

  // Read simulated sensor data

  if (simulationMode) {

    sensorAzimuth = azimuthSlider.value();

    sensorAltitude = altitudeSlider.value();

  }

  // Update celestial matching

  updateCelestialStates();

  // Sensor information

  fill(255);

  textSize(18);

  text(
    "Azimuth: " +
    sensorAzimuth.toFixed(2) + "°",
    30,
    40
  );

  text(
    "Altitude: " +
    sensorAltitude.toFixed(2) + "°",
    30,
    70
  );

  // Connection status

  textSize(14);

  fill(serialConnected ? "#00FFAA" : "#FF5555");

  text(
    serialConnected
      ? "Arduino Connected"
      : "Arduino Disconnected",
    30,
    110
  );

  fill(simulationMode ? "#00FFAA" : "#FFFFFF");

  text(
    simulationMode
      ? "Simulation Mode"
      : "Arduino Mode",
    30,
    135
  );

  // Astronomy status

  fill(astronomyDataReady ? "#00FFAA" : "#FF5555");

  text(
    astronomyDataReady
      ? "Astronomy Data Ready"
      : "Waiting for Astronomy Data",
    30,
    165
  );

  // Observer location

  fill(255);

  if (observerReady) {

    textSize(13);

    text(
      "Latitude: " + observerLatitude,
      30,
      195
    );

    text(
      "Longitude: " + observerLongitude,
      30,
      215
    );

  }

  // API refresh information

  if (nextApiRequestTime) {

    textSize(13);

    fill(180, 200, 255);

    text(
      "Next API refresh: " +
      new Date(nextApiRequestTime).toLocaleTimeString(),
      30,
      245
    );

  }

  // Matching results

  let y = 290;

  for (const name in celestialStates) {

    const state = celestialStates[name];

    fill(
      state.matched
        ? "#00FFAA"
        : "#FFFFFF"
    );

    textSize(13);

    text(
      name +
      " | AZ: " +
      state.azimuthDifference.toFixed(1) +
      "° | ALT: " +
      state.altitudeDifference.toFixed(1) +
      "° | " +
      (state.matched ? "MATCHED" : "NOT MATCHED"),

      30,
      y
    );

    y += 23;

  }

  // Visual effects

  drawCelestialEffects();

}


/* ========================================
   4. ZIP CODE SEARCH
======================================== */

async function searchZip() {

  const zip = zipInput.value().trim();

  if (!/^\d{5}$/.test(zip)) {

    resultText.html(
      "Please enter a valid 5-digit ZIP Code."
    );

    return;

  }

  resultText.html("Searching ZIP Code...");

  try {

    const response = await fetch(
      `https://api.zippopotam.us/us/${zip}`
    );

    if (!response.ok) {

      throw new Error("ZIP Code not found.");

    }

    const data = await response.json();

    const place = data.places[0];

    const latitude = Number(place.latitude);

    const longitude = Number(place.longitude);

    const city = place["place name"];

    const state = place.state;

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {

      throw new Error("Invalid coordinates.");

    }

    // Save observer information

    observerLatitude = latitude;

    observerLongitude = longitude;

    observerReady = true;

    currentZip = zip;

    resultText.html(
      "City: " + city +
      "<br>State: " + state +
      "<br>Latitude: " + latitude +
      "<br>Longitude: " + longitude
    );

    console.log("ZIP Code:", zip);

    console.log("Observer coordinates:", {
      latitude,
      longitude
    });

    // Request astronomy data immediately

    await fetchAstronomyData();

    // Reset the 15-minute refresh timer

    startAstronomyRefreshTimer();

  } catch (error) {

    console.error("ZIP Code error:", error);

    resultText.html(
      "Error: " + error.message
    );

  }

}


/* ========================================
   5. ASTRONOMY API REQUEST
======================================== */


async function fetchAstronomyData(force = false) {

  if (!observerReady) return;

  if (apiRequestInProgress && !force) {
    return;
  }

  // Cancel previous request if necessary

  if (force && astronomyAbortController) {
    astronomyAbortController.abort();
  }

  const requestId = ++astronomyRequestId;

  astronomyAbortController = new AbortController();

  const signal = astronomyAbortController.signal;

  apiRequestInProgress = true;

  lastApiRequestTime = Date.now();

  try {

    // Current UTC time

    const now = new Date();

    const utcDateTime = now
      .toISOString()
      .replace(/\.\d{3}Z$/, "");

    // Build GET parameters

    const params = new URLSearchParams({

      lat: String(observerLatitude),

      lon: String(observerLongitude),

      elev: "0",

      datetime: utcDateTime,

      zone: "0"

    });

    // GET request to Render

    const response = await fetch(
      `/positions?${params.toString()}`,
      {
        method: "GET",
        signal: signal
      }
    );

    if (!response.ok) {

      throw new Error(
        `Render request failed: ${response.status}`
      );

    }

    const data = await response.json();

    // Ignore outdated responses

    if (requestId !== astronomyRequestId) {
      return;
    }

    // Display raw response for debugging

    console.log("Raw astronomy response:", data);

    // Extract celestial positions

    const positions = Array.isArray(data)
      ? data
      : data.positions ?? data.data;

    if (!Array.isArray(positions)) {

      throw new Error(
        "Unexpected API response format. Check console."
      );

    }

    const processedBodies = positions.map(body => {

      return {

        name: body.name,

        azimuth: parseAstronomyAngle(body.az),

        altitude: parseAstronomyAngle(body.alt),

        ra: body.ra,

        dec: body.dec

      };

    }).filter(body =>

      Number.isFinite(body.azimuth) &&
      Number.isFinite(body.altitude)

    );

    if (processedBodies.length === 0) {

      throw new Error(
        "No valid celestial position data."
      );

    }

    celestialBodies = processedBodies;

    astronomyDataReady = true;

    celestialStates = {};

    console.log(
      "Processed celestial bodies:",
      celestialBodies
    );

    resultText.html(
      "Astronomy data loaded successfully!" +
      "<br>Celestial bodies: " +
      celestialBodies.length
    );

  } catch (error) {

    if (error.name === "AbortError") {

      console.log("Previous request cancelled.");

    } else if (requestId === astronomyRequestId) {

      console.error("Astronomy API error:", error);

      resultText.html(
        "API request failed: " + error.message
      );

    }

  } finally {

    if (requestId === astronomyRequestId) {

      apiRequestInProgress = false;

      astronomyAbortController = null;

    }

  }

}



/* ========================================
   6. 15-MINUTE REFRESH TIMER
======================================== */

function startAstronomyRefreshTimer() {

  // Clear previous timer

  if (astronomyRefreshTimer !== null) {

    clearInterval(astronomyRefreshTimer);

  }

  // Set next refresh time

  nextApiRequestTime =
    Date.now() + API_REFRESH_INTERVAL;

  // Request every 15 minutes

  astronomyRefreshTimer = setInterval(() => {

    if (!observerReady) return;

    if (apiRequestInProgress) {

      console.log(
        "Refresh skipped: request still running."
      );

      return;

    }

    console.log(
      "Automatic astronomy refresh."
    );

    fetchAstronomyData();

    nextApiRequestTime =
      Date.now() + API_REFRESH_INTERVAL;

  }, API_REFRESH_INTERVAL);

}


/* ========================================
   7. ANGLE CONVERSION
======================================== */

function parseAstronomyAngle(value) {

  if (typeof value === "number") {

    return value;

  }

  if (typeof value !== "string") {

    return NaN;

  }

  const numbers = value.match(
    /[-+]?\d+(?:\.\d+)?/g
  );

  if (!numbers || numbers.length === 0) {

    return NaN;

  }

  const degrees = Number(numbers[0]);

  const minutes = numbers.length > 1
    ? Number(numbers[1])
    : 0;

  const seconds = numbers.length > 2
    ? Number(numbers[2])
    : 0;

  const sign = degrees < 0 ? -1 : 1;

  return sign * (

    Math.abs(degrees) +

    minutes / 60 +

    seconds / 3600

  );

}


/* ========================================
   8. ANGLE DIFFERENCE
======================================== */

function angleDifference(a, b) {

  let difference = Math.abs(a - b) % 360;

  if (difference > 180) {

    difference = 360 - difference;

  }

  return difference;

}


/* ========================================
   9. CELESTIAL BODY COMPARISON
======================================== */

function compareCelestialBodies() {

  if (!astronomyDataReady) {

    return [];

  }

  return celestialBodies.map(body => {

    const azimuthDiff = angleDifference(
      sensorAzimuth,
      body.azimuth
    );

    const altitudeDiff = Math.abs(
      sensorAltitude - body.altitude
    );

    return {

      name: body.name,

      azimuthDifference: azimuthDiff,

      altitudeDifference: altitudeDiff

    };

  });

}


/* ========================================
   10. MATCHING STATE MANAGEMENT
======================================== */

function updateCelestialStates() {

  if (!astronomyDataReady) return;

  const results = compareCelestialBodies();

  for (const result of results) {

    const name = result.name;

    if (!celestialStates[name]) {

      celestialStates[name] = {

        matched: false,

        azimuthDifference: 360,

        altitudeDifference: 180,

        effectActive: false,

        matchCount: 0

      };

    }

    const state = celestialStates[name];

    const threshold = state.matched
      ? EXIT_THRESHOLD
      : ENTER_THRESHOLD;

    const matched =

      result.azimuthDifference <= threshold &&

      result.altitudeDifference <= threshold;

    const justMatched =
      !state.matched && matched;

    state.azimuthDifference =
      result.azimuthDifference;

    state.altitudeDifference =
      result.altitudeDifference;

    state.matched = matched;

    if (justMatched) {

      state.effectActive = true;

      state.matchCount++;

      triggerCelestialEffect(name);

      console.log(
        "CELESTIAL MATCH:",
        name,
        result
      );

    }

    if (!matched) {

      state.effectActive = false;

    }

  }

}


/* ========================================
   11. VISUAL EFFECTS
======================================== */

function triggerCelestialEffect(name) {

  activeEffects.push({

    name: name,

    startTime: millis(),

    duration: 2000

  });

  console.log(
    "Effect triggered:",
    name
  );

}


function drawCelestialEffects() {

  for (
    let i = activeEffects.length - 1;
    i >= 0;
    i--
  ) {

    const effect = activeEffects[i];

    const elapsed =
      millis() - effect.startTime;

    if (elapsed > effect.duration) {

      activeEffects.splice(i, 1);

      continue;

    }

    const progress =
      elapsed / effect.duration;

    const alpha =
      255 * (1 - progress);

    const size =
      30 + progress * 200;

    push();

    noFill();

    stroke(100, 200, 255, alpha);

    strokeWeight(3);

    circle(
      width / 2,
      height / 2,
      size
    );

    fill(255, alpha);

    noStroke();

    textAlign(CENTER);

    textSize(20);

    text(
      effect.name,
      width / 2,
      height / 2 + 130
    );

    pop();

  }

}


/* ========================================
   12. ARDUINO CONNECTION
======================================== */

async function connectArduino() {

  try {

    serialPort =
      await navigator.serial.requestPort();

    await serialPort.open({

      baudRate: 115200

    });

    serialConnected = true;

    simulationMode = false;

    simulationButton.html(
      "Switch to Simulation"
    );

    console.log("Arduino connected.");

    readSerialData();

  } catch (error) {

    console.error(
      "Serial connection failed:",
      error
    );

  }

}


/* ========================================
   13. SERIAL DATA READING
======================================== */

async function readSerialData() {

  const decoder = new TextDecoderStream();

  const closed = serialPort.readable.pipeTo(
    decoder.writable
  );

  serialReader =
    decoder.readable.getReader();

  let buffer = "";

  try {

    while (true) {

      const { value, done } =
        await serialReader.read();

      if (done) break;

      buffer += value;

      const lines = buffer.split("\n");

      buffer = lines.pop();

      for (let line of lines) {

        line = line.trim();

        if (!line.startsWith("{")) continue;

        try {

          const data = JSON.parse(line);

          if (

            Number.isFinite(data.azimuth) &&

            Number.isFinite(data.altitude)

          ) {

            sensorAzimuth = data.azimuth;

            sensorAltitude = data.altitude;

          }

        } catch (error) {

          console.error(
            "Invalid sensor JSON:",
            line
          );

        }

      }

    }

  } catch (error) {

    console.error(
      "Serial read error:",
      error
    );

  } finally {

    serialConnected = false;

    serialReader.releaseLock();

    await closed.catch(() => {});

  }

}
