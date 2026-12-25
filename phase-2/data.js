// =====================================================================
//  DATA: the weather and the whole city agenda. Both are open, no keys.
// =====================================================================
const CITY = { name: "Barcelona", latitude: 41.39, longitude: 2.17, timezone: "Europe/Madrid" };
const BCN_AGENDA = "3abb2414-1ee0-446e-9c25-380e938adb73";

// ---- Dates, always on Barcelona time --------------------------------
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: CITY.timezone }); // YYYY-MM-DD
const addDays = (iso, n) => new Date(Date.parse(iso + "T12:00Z") + n * 864e5).toISOString().slice(0, 10);
const weekdayOf = (iso) => new Date(iso + "T12:00Z").getUTCDay();
function nowMinutes() {
  const [h, m] = new Date().toLocaleTimeString("en-GB", { timeZone: CITY.timezone, hour: "2-digit", minute: "2-digit" }).split(":");
  return h * 60 + +m;
}
function rangeFor(when, custom) {
  const t = today(), d = weekdayOf(t);
  if (when === "tomorrow") return [addDays(t, 1), addDays(t, 1)];
  if (when === "two") return [t, addDays(t, 1)];
  if (when === "weekend") return d === 0 ? [t, t] : [addDays(t, 6 - d), addDays(t, 7 - d)];
  if (when === "week") return [t, addDays(t, 6)];
  if (when === "custom") return custom;
  return [t, t];
}
function datesBetween([from, to]) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

// ---- One polite request: if the server is busy, wait and try again --
async function getJSON(url, tries = 4) {
  for (let i = 0; ; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.json();
      throw new Error("status " + response.status);
    } catch (err) {
      if (i + 1 >= tries) throw err;
      await new Promise((r) => setTimeout(r, 700 * 2 ** i + Math.random() * 500));
    }
  }
}

// ---- Weather: 16 days, one object per date --------------------------
async function getWeather() {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: CITY.latitude, longitude: CITY.longitude, timezone: CITY.timezone, forecast_days: 16,
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
  });
  const { daily } = await getJSON(url);
  return Object.fromEntries(daily.time.map((date, i) => [date, {
    code: daily.weather_code[i], max: Math.round(daily.temperature_2m_max[i]), min: Math.round(daily.temperature_2m_min[i]),
    rain: daily.precipitation_probability_max[i],
  }]));
}
function sky(code) {
  if (code === 0) return { icon: "☀️", name: "clear", mood: "sun" };
  if (code <= 2) return { icon: "⛅", name: "partly cloudy", mood: "sun" };
  if (code === 3) return { icon: "☁️", name: "cloudy", mood: "cloud" };
  if (code <= 48) return { icon: "🌫️", name: "fog", mood: "cloud" };
  if (code <= 67) return { icon: "🌧️", name: "rain", mood: "rain" };
  if (code <= 77) return { icon: "❄️", name: "snow", mood: "cloud" };
  if (code <= 82) return { icon: "🌦️", name: "showers", mood: "rain" };
  return { icon: "⛈️", name: "storm", mood: "rain" };
}

// ---- Events: no LIMIT, we want every one ----------------------------
// Saved on the device for 6 hours, so changing dates is instant and the
// app still works when the city's server doesn't.
async function getEvents(from, to) {
  const key = `letsgo2:${from}:${to}`;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  if (saved && Date.now() - saved.at < 6 * 36e5) return { events: saved.events.map(prepare), old: false };

  const sql = `
    SELECT register_id, name, start_date, end_date, addresses_road_name, addresses_start_street_number,
           addresses_neighborhood_name, addresses_district_name, geo_epgs_4326_lat, geo_epgs_4326_lon, timetable
    FROM "${BCN_AGENDA}"
    WHERE start_date <= '${to}T23:59:59' AND end_date >= '${from}'`;
  const url = new URL("https://opendata-ajuntament.barcelona.cat/data/api/action/datastore_search_sql");
  url.search = new URLSearchParams({ sql });

  try {
    const data = await getJSON(url);
    const seen = new Set();
    const events = data.result.records.map(simplify).filter((e) => e.name && !seen.has(e.id) && seen.add(e.id));
    try {
      Object.keys(localStorage).filter((k) => k.startsWith("letsgo2:")).forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(key, JSON.stringify({ at: Date.now(), events }));
    } catch {} // storage full or blocked: carry on without it
    return { events: events.map(prepare), old: false };
  } catch (err) {
    if (saved) return { events: saved.events.map(prepare), old: true };
    throw err;
  }
}

function simplify(e) {
  const lat = Number(e.geo_epgs_4326_lat), lon = Number(e.geo_epgs_4326_lon);
  const inCity = lat > 41.2 && lat < 41.6 && lon > 1.9 && lon < 2.4; // a few coordinates are wrong
  return {
    id: String(e.register_id).replace(/\D/g, ""),
    name: (e.name || "").replace(/\s+/g, " ").trim(),
    from: e.start_date.slice(0, 10),
    to: (e.end_date || e.start_date).slice(0, 10),
    street: [e.addresses_road_name, e.addresses_start_street_number].filter(Boolean).join(" "),
    area: e.addresses_neighborhood_name || e.addresses_district_name || "",
    at: inCity ? [lat, lon] : null,
    rows: readTimetable(e.timetable),
  };
}
function prepare(e) {
  return { ...e, cats: categoriesOf(e.name), price: priceOf(e.rows), days: {} };
}

// ---- Categories ------------------------------------------------------
// The dataset has category columns but they are empty, so we look for
// Catalan words in the name. An event can have more than one.
const CATEGORIES = {
  exhibitions: { icon: "🖼️", words: ["exposici", "museu", "col·leccio", "fotografi", "mostra"] },
  music: { icon: "🎸", words: ["concert", "musica", "jazz", "orquestra", "coral", "opera", "canco", "nadales", "gospel", "flamenc", "ballada", "disco"] },
  stage: { icon: "🎭", words: ["teatre", "espectacle", "dansa", "circ ", "magia", "comedia", "musical", "ballet", "titelles", "pastorets"] },
  family: { icon: "🧸", words: ["famili", "infant", "nadons", "nens", "conte", "joguines", "titelles"] },
  workshops: { icon: "🛠️", words: ["taller", "curs ", "conferencia", "xerrada", "visita", "itinerari", "club de lectura"] },
  christmas: { icon: "🎄", words: ["nadal", "pessebre", "reis", "sant esteve", "cap d'any"] },
};
function categoriesOf(name) {
  const text = plain(name) + " ";
  const found = Object.keys(CATEGORIES).filter((c) => CATEGORIES[c].words.some((w) => text.includes(w)));
  return found.length ? found : ["other"];
}

// 0 = free, a number = first price in euros, null = not said
function priceOf(rows) {
  const text = rows.map((r) => r.prices || "").join(" ");
  const euros = text.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)/i);
  if (euros) return Number(euros[1].replace(",", "."));
  return /gratu/i.test(text) ? 0 : null;
}

// Status for one date, remembered so we only work it out once.
// For today, an event that already finished counts as closed.
function dayStatus(event, iso) {
  const s = (event.days[iso] ??= statusOn(event, iso));
  if (s.hours && iso === today() && nowMinutes() >= s.hours.end) return { state: "closed" };
  return s;
}

function distanceKm([lat1, lon1], [lat2, lon2]) {
  const rad = Math.PI / 180;
  return 6371 * Math.hypot((lon2 - lon1) * rad * Math.cos(((lat1 + lat2) * rad) / 2), (lat2 - lat1) * rad);
}
