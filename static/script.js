// ===== 1. Grab the parts of the page we need =====
const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");
const unitBtn   = document.getElementById("unitBtn");
const errorBox  = document.getElementById("error");
const currentBox  = document.getElementById("current");
const forecastBox = document.getElementById("forecast");

let useCelsius = true;   // which unit we show
let lastData = null;     // remember the last result so the °C/°F switch can redraw

// ===== 2. Helpers =====
function showTemp(c) {
  return useCelsius ? `${Math.round(c)}°C` : `${Math.round(c * 9 / 5 + 32)}°F`;
}
function iconUrl(code) {
  return `https://openweathermap.org/img/wn/${code}@2x.png`;
}

// ===== 3. Ask OUR Flask API for the weather =====
async function getWeather() {
  const city = cityInput.value.trim();
  if (!city) { errorBox.textContent = "Please enter a city"; return; }
  errorBox.textContent = "Loading...";

  try {
    const res  = await fetch(`/api/weather?city=${encodeURIComponent(city)}`);
    const data = await res.json();
    if (!res.ok) { errorBox.textContent = data.error; return; }
    errorBox.textContent = "";
    lastData = data;
    render();
  } catch (e) {
    errorBox.textContent = "Something went wrong. Check your internet.";
  }
}

// ===== 4. Draw everything on the page =====
function render() {
  if (!lastData) return;
  showCurrent(lastData.current);
  showForecast(lastData.forecast);
    showPlanner(lastData.forecast);
}

function showCurrent(c) {
  currentBox.innerHTML = `
    <h2>${c.name}, ${c.sys.country}</h2>
    <div class="current-top">
      <img src="${iconUrl(c.weather[0].icon)}" alt="">
      <span class="temp">${showTemp(c.main.temp)}</span>
    </div>
    <p>${c.weather[0].description}</p>
    <div class="details">
      <span>💧 Humidity: ${c.main.humidity}%</span>
      <span>🌬️ Wind: ${c.wind.speed} m/s</span>
    </div>`;
  currentBox.classList.remove("hidden");
}

function showForecast(f) {
  // the API gives a reading every 3 hours; keep the 12:00 reading of each day
  const days = f.list.filter(item => item.dt_txt.includes("12:00:00")).slice(0, 5);
  forecastBox.innerHTML = days.map(d => `
    <div class="day">
      <strong>${new Date(d.dt * 1000).toLocaleDateString("en", { weekday: "short" })}</strong>
      <img src="${iconUrl(d.weather[0].icon)}" alt="" width="50">
      <div>${showTemp(d.main.temp)}</div>
    </div>`).join("");
  forecastBox.classList.remove("hidden");
}

// ===== 5. Buttons =====
searchBtn.addEventListener("click", getWeather);
cityInput.addEventListener("keydown", e => { if (e.key === "Enter") getWeather(); });
unitBtn.addEventListener("click", () => {
  useCelsius = !useCelsius;
  unitBtn.textContent = useCelsius ? "°F" : "°C";
  render();
});

// ===== 6. SMART OUTDOOR PLANNER (our unique feature) =====
const plannerBox = document.getElementById("planner");

// Give one 3-hour forecast block a comfort score out of 100
function comfortScore(item) {
  const t    = item.main.feels_like;      // "feels like" temperature in °C
  const hum  = item.main.humidity;        // %
  const wind = item.wind.speed;           // m/s
  const rain = item.pop || 0;             // chance of rain, 0 to 1

  let score = 100;
  if (t > 26) score -= (t - 26) * 4;      // too hot
  if (t < 18) score -= (18 - t) * 4;      // too cold
  if (hum > 60) score -= (hum - 60) * 0.5; // too humid
  if (wind > 8) score -= (wind - 8) * 4;  // too windy
  score -= rain * 50;                     // likely to rain
  return Math.max(0, Math.min(100, Math.round(score)));
}

function showPlanner(f) {
  const next24h = f.list.slice(0, 8);     // 8 blocks x 3 hours = next 24 hours
    const daytime = next24h.filter(i => {
    const h = new Date(i.dt * 1000).getHours();
    return h >= 6 && h <= 21;
  });
  const scored  = daytime.map(item => ({ item, score: comfortScore(item) }));
  const best    = scored.reduce((a, b) => (b.score > a.score ? b : a));

  const start = new Date(best.item.dt * 1000);
  const end   = new Date(start.getTime() + 3 * 60 * 60 * 1000);
  const fmt   = d => d.toLocaleTimeString("en", { hour: "numeric" });

  // What to wear and carry
  const t = best.item.main.feels_like;
  const tips = [];
  if (t >= 30) tips.push("🧴 Sunscreen and 🕶️ sunglasses", "💧 Carry plenty of water", "👕 Light cotton clothes");
  else if (t >= 20) tips.push("👕 T-shirt weather", "💧 A bottle of water");
  else tips.push("🧥 Bring a jacket");
  if ((best.item.pop || 0) > 0.3) tips.push("☂️ Take an umbrella");
  if (best.item.wind.speed > 8) tips.push("🌬️ Windy, so hold on to your hat");

  // Heat warning if any of the next 24 hours feels 40°C or more
  const hottest = Math.max(...next24h.map(i => i.main.feels_like));
  const warning = hottest >= 40
    ? `<div class="warning">🔥 Heat warning: it will feel like ${showTemp(hottest)}. Avoid going out at midday.</div>`
    : "";

  plannerBox.innerHTML = `
    <h2>🧭 Smart Outdoor Planner</h2>
    <p>Best time to go out in the next 24 hours:</p>
    <p><strong>${fmt(start)} to ${fmt(end)}</strong></p>
    <p class="score">${best.score}/100 comfort</p>
    <ul class="tips">${tips.map(x => `<li>${x}</li>`).join("")}</ul>
    ${warning}`;
  plannerBox.classList.remove("hidden");
}
