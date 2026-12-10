const DATA_URL = "https://www.hamqsl.com/solarxml.php";
const REFRESH_INTERVAL = 3 * 60 * 60 * 1000;
const kIndexLabels = ["Inactive", "Very quiet", "Quiet", "Unsettled", "Active", "Minor storm", "Major storm", "Severe storm", "Very severe storm", "Extremely severe storm"];
let refreshInProgress = false;

function updateClock() {
  const now = new Date();
  document.getElementById("utc-clock").textContent = `UTC ${new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).format(now)}`;
}

function parseSourceTimestamp(value) {
  const match = value.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})\s+(\d{2})(\d{2})\s+GMT$/);
  if (!match) return null;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = months.indexOf(match[2]);
  if (month < 0) return null;
  const date = new Date(Date.UTC(Number(match[3]), month, Number(match[1]), Number(match[4]), Number(match[5])));
  return Number.isFinite(date.getTime()) ? date : null;
}

function classifySfi(value) {
  if (value >= 100) return { label: "Best", className: "condition-good" };
  if (value >= 90) return { label: "Better", className: "condition-good" };
  if (value >= 80) return { label: "Good", className: "condition-moderate" };
  return { label: "Not good", className: "condition-alert" };
}

function classifyAIndex(value) {
  if (value <= 7) return { label: "Quiet", className: "condition-good" };
  if (value <= 15) return { label: "Unsettled", className: "condition-moderate" };
  if (value <= 29) return { label: "Active", className: "condition-moderate" };
  if (value <= 49) return { label: "Minor storm", className: "condition-alert" };
  if (value <= 99) return { label: "Major storm", className: "condition-alert" };
  return { label: "Severe storm", className: "condition-alert" };
}

function setMetric(id, value, classification) {
  document.getElementById(`${id}-value`).textContent = value;
  const state = document.getElementById(`${id}-state`);
  state.textContent = classification.label;
  state.className = classification.className;
}

function readNumber(xml, tag) {
  const text = xml.querySelector(tag)?.textContent.trim();
  const value = Number(text);
  if (!text || !Number.isFinite(value)) throw new Error(`Solar-terrestrial feed has no valid ${tag} reading`);
  return value;
}

function readText(xml, tag) {
  return xml.querySelector(tag)?.textContent.trim() || "—";
}

function conditionClass(condition) {
  const value = condition.toLowerCase();
  if (value.includes("good")) return "tag-good";
  if (value.includes("fair")) return "tag-fair";
  return "tag-limited";
}

function renderBands(xml) {
  const bands = [...xml.querySelectorAll("calculatedconditions band")];
  if (!bands.length) throw new Error("Solar-terrestrial feed has no HF band conditions");
  const groupedBands = new Map();
  for (const band of bands) {
    const name = band.getAttribute("name");
    const time = band.getAttribute("time");
    const condition = band.textContent.trim();
    if (!name || !["day", "night"].includes(time) || !condition) continue;
    if (!groupedBands.has(name)) groupedBands.set(name, {});
    groupedBands.get(name)[time] = condition;
  }

  const rows = document.getElementById("band-rows");
  rows.replaceChildren();
  for (const [name, conditions] of groupedBands) {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    const bandName = document.createElement("span");
    bandName.className = "band-name";
    bandName.textContent = name;
    nameCell.append(bandName);
    row.append(nameCell);
    for (const time of ["day", "night"]) {
      const cell = document.createElement("td");
      const condition = conditions[time] || "No report";
      const tag = document.createElement("span");
      tag.className = `band-tag ${conditionClass(condition)}`;
      tag.textContent = condition;
      cell.append(tag);
      row.append(cell);
    }
    rows.append(row);
  }
}

function updateGeomagneticNote(kp, aIndex) {
  const note = document.getElementById("geomagnetic-note");
  if (kp < 5 && aIndex < 16) {
    note.hidden = true;
    return;
  }
  note.hidden = false;
  note.textContent = `Geomagnetic activity is elevated (K ${kp}, A ${aIndex}). HF paths may be disturbed; conditions vary by location and band.`;
}

function refreshCharts() {
  const stamp = Date.now();
  for (const image of document.querySelectorAll(".live-chart")) {
    image.src = `https://www.hamqsl.com/${image.dataset.chart}.php?refresh=${stamp}`;
  }
}

async function loadConditions() {
  if (refreshInProgress) return;
  refreshInProgress = true;
  try {
    const feedUrl = new URL(
      window.location.protocol === "file:" ? DATA_URL : "conditions.xml",
      document.baseURI,
    );
    feedUrl.searchParams.set("refresh", Date.now());
    const response = await fetch(feedUrl, { cache: "no-store" });
    if (!response.ok) throw new Error(`Global solar-terrestrial feed returned ${response.status}`);
    const text = await response.text();
    const xml = new DOMParser().parseFromString(text, "application/xml");
    if (xml.querySelector("parsererror") || !xml.querySelector("solardata")) {
      throw new Error("Global solar-terrestrial feed returned invalid XML");
    }

    const sfi = readNumber(xml, "solarflux");
    const kp = readNumber(xml, "kindex");
    const aIndex = readNumber(xml, "aindex");
    const wind = readNumber(xml, "solarwind");
    const sourceUpdate = readText(xml, "updated");
    const timestamp = parseSourceTimestamp(sourceUpdate);
    setMetric("sfi", Math.round(sfi), classifySfi(sfi));
    setMetric("kp", kp, {
      label: kIndexLabels[Math.round(kp)] || "No report",
      className: kp < 4 ? "condition-good" : kp < 5 ? "condition-moderate" : "condition-alert",
    });
    setMetric("aindex", Math.round(aIndex), classifyAIndex(aIndex));
    setMetric("wind", Math.round(wind), {
      label: wind >= 600 ? "Elevated" : "Typical",
      className: wind >= 600 ? "condition-moderate" : "condition-good",
    });
    document.getElementById("sunspots-value").textContent = readText(xml, "sunspots");
    document.getElementById("xray-value").textContent = readText(xml, "xray");
    document.getElementById("geomag-value").textContent = readText(xml, "geomagfield");
    document.getElementById("noise-value").textContent = readText(xml, "signalnoise");
    document.getElementById("source-updated").textContent = timestamp
      ? `${new Intl.DateTimeFormat("en-GB", {
        timeZone: "UTC", day: "2-digit", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      }).format(timestamp)} GMT`
      : sourceUpdate;
    renderBands(xml);
    updateGeomagneticNote(kp, aIndex);
    document.getElementById("feed-status").textContent = "Global data loaded · refreshes every 3 hours";
  } catch (error) {
    console.warn("Unable to refresh global propagation conditions:", error);
    document.getElementById("feed-status").textContent = "Refresh failed · showing last available data";
    if (document.getElementById("source-updated").textContent === "—") {
      for (const id of ["sfi", "kp", "aindex", "wind"]) {
        const state = document.getElementById(`${id}-state`);
        state.textContent = "Unavailable";
        state.className = "condition-moderate";
      }
    }
  } finally {
    refreshCharts();
    refreshInProgress = false;
  }
}

function locatorToCoordinates(locator) {
  const value = locator.trim().toUpperCase();
  if (!/^[A-R]{2}[0-9]{2}(?:[A-X]{2})?$/.test(value)) {
    throw new Error("Use a valid 4- or 6-character Maidenhead locator, such as IO91 or IO91WM.");
  }

  let longitude = -180 + (value.charCodeAt(0) - 65) * 20;
  let latitude = -90 + (value.charCodeAt(1) - 65) * 10;
  let longitudeWidth = 20;
  let latitudeHeight = 10;
  longitude += Number(value[2]) * 2;
  latitude += Number(value[3]);
  longitudeWidth = 2;
  latitudeHeight = 1;
  if (value.length === 6) {
    longitude += (value.charCodeAt(4) - 65) * (longitudeWidth / 24);
    latitude += (value.charCodeAt(5) - 65) * (latitudeHeight / 24);
    longitudeWidth /= 24;
    latitudeHeight /= 24;
  }
  return {
    latitude: latitude + latitudeHeight / 2,
    longitude: longitude + longitudeWidth / 2,
    locator: value,
  };
}

function calculatePath(from, to) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const deltaLatitude = radians(to.latitude - from.latitude);
  const deltaLongitude = radians(to.longitude - from.longitude);
  const fromLatitude = radians(from.latitude);
  const toLatitude = radians(to.latitude);
  const haversine = Math.sin(deltaLatitude / 2) ** 2
    + Math.cos(fromLatitude) * Math.cos(toLatitude) * Math.sin(deltaLongitude / 2) ** 2;
  const distance = 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
  const y = Math.sin(deltaLongitude) * Math.cos(toLatitude);
  const x = Math.cos(fromLatitude) * Math.sin(toLatitude)
    - Math.sin(fromLatitude) * Math.cos(toLatitude) * Math.cos(deltaLongitude);
  const bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  return { distance: Math.round(distance), bearing: Math.round(bearing) };
}

function updatePath() {
  const error = document.getElementById("form-error");
  const fromInput = document.getElementById("from-grid");
  const toInput = document.getElementById("to-grid");
  try {
    const from = locatorToCoordinates(fromInput.value);
    const to = locatorToCoordinates(toInput.value);
    const path = calculatePath(from, to);
    document.getElementById("distance-value").textContent = path.distance.toLocaleString("en-GB");
    document.getElementById("bearing-value").textContent = String(path.bearing).padStart(3, "0");
    document.getElementById("from-label").textContent = from.locator;
    document.getElementById("to-label").textContent = to.locator;
    fromInput.value = from.locator;
    toInput.value = to.locator;
    error.hidden = true;
    error.textContent = "";
  } catch (exception) {
    error.textContent = exception.message;
    error.hidden = false;
  }
}

document.getElementById("planner-form").addEventListener("submit", (event) => {
  event.preventDefault();
  updatePath();
});

document.getElementById("from-grid").addEventListener("input", () => {
  document.getElementById("form-error").hidden = true;
});
document.getElementById("to-grid").addEventListener("input", () => {
  document.getElementById("form-error").hidden = true;
});

updateClock();
window.setInterval(updateClock, 1000);
updatePath();
loadConditions();
window.setInterval(loadConditions, REFRESH_INTERVAL);
