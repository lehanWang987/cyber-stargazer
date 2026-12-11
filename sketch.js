
let zipInput;
let searchButton;
let resultText;
// ========================================
// 1. Global variables
// ========================================

// Arduino sensor values

let sensorAzimuth = 0;
let sensorAltitude = 0;

// Astronomy data

let celestialBodies = [];

let astronomyDataReady = false;

// Observer location

let observerLatitude = 0;
let observerLongitude = 0;

let observerReady = false;

// Serial connection

let serialConnected = false;

// Celestial states

let celestialStates = {};

// Visual effects

let activeEffects = [];

// Render backend

const RENDER_URL =
  "https://cyber-stargazer.onrender.com";

// Matching thresholds

const ENTER_THRESHOLD = 10;
const EXIT_THRESHOLD = 13;


// ========================================
// 2. Setup
// ========================================

function setup() {

  createCanvas(500, 500);

  background(10, 10, 25);

  // Arduino connection button

  let connectButton = createButton(
    "Connect Arduino"
  );


  connectButton.mousePressed(connectArduino);

  // Optional test button for astronomy API
  // Replace test coordinates with your ZIP result.

  let testButton = createButton(
    "Load Astronomy Data"
  );

  testButton.mousePressed(() => {

    onZipCodeResolved(
      40.7128,
      -74.0060
    );

  });

  zipInput = createInput("");
  zipInput.position(100, 300);
  zipInput.size(180);
  zipInput.attribute("placeholder", "Enter US ZIP Code");


  searchButton = createButton("Search");
  searchButton.position(300, 300);
  searchButton.mousePressed(searchZip);


  resultText = createP("Enter a ZIP Code to begin.");
  resultText.position(80, 350);

}


// ========================================
// 3. Main draw loop
// ========================================

function draw() {

  background(10, 10, 25);

  // Update matching states

  updateCelestialStates();

  // Display sensor information

  fill(255);

  textSize(20);

  text(
    "Azimuth: " +
    sensorAzimuth.toFixed(2) +
    "°",
    30,
    40
  );

  text(
    "Altitude: " +
    sensorAltitude.toFixed(2) +
    "°",
    30,
    70
  );

  noStroke();
  // text("US ZIP Code Locator", width / 2, 55);

  // Display connection status

  textSize(14);

  fill(serialConnected ? "#00FFAA" : "#FF5555");

  text(
    serialConnected
      ? "Arduino Connected"
      : "Arduino Disconnected",
    30,
    105
  );

  fill(astronomyDataReady ? "#00FFAA" : "#FF5555");

  text(
    astronomyDataReady
      ? "Astronomy Data Ready"
      : "Waiting for Astronomy Data",
    30,
    130
  );

  // Display celestial matching results

  let y = 180;

  for (const name in celestialStates) {

    const state = celestialStates[name];

    fill(
      state.matched
        ? "#00FFAA"
        : "#FFFFFF"
    );

    textSize(15);

    text(
      `${name} | ` +
      `AZ: ${state.azimuthDifference.toFixed(1)}° | ` +
      `ALT: ${state.altitudeDifference.toFixed(1)}° | ` +
      `${state.matched ? "MATCHED" : "NOT MATCHED"}`,
      30,
      y
    );

    y += 30;

  }

  // Draw visual effects

  // drawCelestialEffects();

}


async function searchZip() {


  let zip = zipInput.value().trim();


  if (!/^\d{5}$/.test(zip)) {
    resultText.html("Please enter a valid 5-digit ZIP Code.");
    return;
  }

  resultText.html("Searching...");


  let url = `https://api.zippopotam.us/us/${zip}`;

  try {


    let response = await fetch(url);


    if (!response.ok) {
      throw new Error("ZIP Code not found.");
    }


    let data = await response.json();


    let place = data.places[0];

    let latitude = Number(place.latitude);
    let longitude = Number(place.longitude);

    let city = place["place name"];
    let state = place.state;


    resultText.html(
      "City: " + city +
      "<br>State: " + state +
      "<br>Latitude: " + latitude +
      "<br>Longitude: " + longitude
    );


    console.log(data);

  } catch (error) {

    resultText.html("Error: " + error.message);

    console.log(error);
  }
}


// ========================================
// 4. ZIP Code callback
// ========================================

function onZipCodeResolved(lat, lon) {

  observerLatitude = lat;

  observerLongitude = lon;

  observerReady = true;

  fetchAstronomyData(lat, lon);

}




// const ENTER_THRESHOLD = 10;
// const EXIT_THRESHOLD = 13;

// ========================================
// Update matching states
// ========================================

function updateCelestialStates() {

  if (!astronomyDataReady) {
    return;
  }

  const results = compareCelestialBodies();

  for (const result of results) {

    const name = result.name;

    // Initialize state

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

    // Detect whether the body has just entered
    // or remained inside the matching area.

    const threshold = state.matched
      ? EXIT_THRESHOLD
      : ENTER_THRESHOLD;

    const matched =

      result.azimuthDifference <= threshold &&

      result.altitudeDifference <= threshold;

    // Detect state transition

    const justMatched =
      !state.matched && matched;

    // Save differences

    state.azimuthDifference =
      result.azimuthDifference;

    state.altitudeDifference =
      result.altitudeDifference;

    state.azimuthMatched =
      result.azimuthDifference <= ENTER_THRESHOLD;

    state.altitudeMatched =
      result.altitudeDifference <= ENTER_THRESHOLD;

    // Update matching status

    state.matched = matched;

    // Trigger once when entering matching state

    if (justMatched) {

      state.effectActive = true;

      state.matchCount++;

      triggerCelestialEffect(name);

    }

    // Reset after leaving matching state

    if (!matched) {

      state.effectActive = false;

    }

  }

}


async function connectArduino() {

  try {

    // Select Arduino serial port
    serialPort = await navigator.serial.requestPort();

    // Open serial connection
    await serialPort.open({
      baudRate: 115200
    });

    serialConnected = true;

    console.log("Arduino connected");

    readSerialData();

  } catch (error) {

    console.error(
      "Serial connection failed:",
      error
    );

  }

}

// ========================================
// Read Arduino serial data
// ========================================

async function readSerialData() {

  const decoder = new TextDecoderStream();

  const closed = serialPort.readable.pipeTo(
    decoder.writable
  );

  serialReader = decoder.readable.getReader();

  let buffer = "";

  try {
    console.log("Serial reader started")
    while (true) {

      // const { value, done } =
      //   await serialReader.read();
      // console.log("Received serial data:", value);

      const { value, done } = await serialReader.read();

console.log("Read completed:", done);
console.log("Received:", value);

      if (done) break;

      buffer += value;

      const lines = buffer.split("\n");

      buffer = lines.pop();

      for (let readline of lines) {

        readline = readline.trim();

        if (!readline.startsWith("{")) {
          continue;
        }

        try {

          const data = JSON.parse(readline);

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
            readline
          );

        }

      }

    }

  } catch (error) {

    console.error("Serial read error:", error);

  } finally {

    serialReader.releaseLock();

    await closed.catch(() => {});

  }

}

