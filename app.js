// =====================================================================
//  Let's Go  (Intro to AI Engineering workshop)
//
//  An AI app is 3 steps:
//    STEP 1  get the weather      -> an HTTP request to an open API
//    STEP 2  get the events       -> an HTTP request to an open API
//    STEP 3  ask an LLM to choose -> one more request, to an AI model
//
//  No API keys anywhere in this code. The AI step signs you in with a
//  free Puter account the first time you press the button.
// =====================================================================

// ---- Your city ------------------------------------------------------
const CITY = {
  name: "Barcelona",
  latitude: 41.39,
  longitude: 2.17,
  timezone: "Europe/Madrid",
};

// ---- Dates: next Saturday and Sunday (or today, if it is the weekend)
function weekendDates() {
  const today = new Date();
  const day = today.getDay(); // 0 = Sunday, 6 = Saturday
  const saturday = new Date(today);
  if (day === 0) saturday.setDate(today.getDate() - 1);
  else saturday.setDate(today.getDate() + (6 - day));
  const sunday = new Date(saturday);
  sunday.setDate(saturday.getDate() + 1);
  const iso = (d) => d.toLocaleDateString("sv-SE"); // gives YYYY-MM-DD
  return { saturday: iso(saturday), sunday: iso(sunday) };
}

// =====================================================================
//  STEP 1: weather forecast from Open-Meteo (free, no key)
//  Docs: https://open-meteo.com/en/docs
// =====================================================================
async function getWeather(dates) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: CITY.latitude,
    longitude: CITY.longitude,
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: CITY.timezone,
    start_date: dates.saturday,
    end_date: dates.sunday,
  });

  console.log("GET", url.toString());       // look at the request
  const response = await fetch(url);
  console.log("status", response.status);   // 200 means OK
  const data = await response.json();
  console.log("weather", data);             // look at the answer

  // Turn the columns into one object per day
  return data.daily.time.map((date, i) => ({
    date,
    sky: describeWeather(data.daily.weather_code[i]),
    max: data.daily.temperature_2m_max[i],
    min: data.daily.temperature_2m_min[i],
    rain_chance: data.daily.precipitation_probability_max[i],
  }));
}

// =====================================================================
//  STEP 2: cultural agenda from Barcelona Open Data (free, no key)
//  Dataset: https://opendata-ajuntament.barcelona.cat/data/en/dataset/agenda-cultural
//  This API accepts SQL in the URL. We ask only for this weekend.
// =====================================================================
const BCN_AGENDA = "3abb2414-1ee0-446e-9c25-380e938adb73"; // the table id

async function getEvents(dates) {
  const sql = `
    SELECT DISTINCT name, start_date, end_date, addresses_district_name, addresses_road_name
    FROM "${BCN_AGENDA}"
    WHERE start_date <= '${dates.sunday}T23:59:59'
      AND end_date   >= '${dates.saturday}'
    ORDER BY start_date DESC
    LIMIT 40`;

  const url = new URL("https://opendata-ajuntament.barcelona.cat/data/api/action/datastore_search_sql");
  url.search = new URLSearchParams({ sql });

  console.log("GET", url.toString());
  const response = await fetch(url);
  console.log("status", response.status);
  const data = await response.json();
  console.log("events", data);

  return data.result.records.map((e) => ({
    name: e.name,
    from: e.start_date.slice(0, 10),
    to: (e.end_date || e.start_date).slice(0, 10),
    where: [e.addresses_road_name, e.addresses_district_name].filter(Boolean).join(", "),
  }));
}

// =====================================================================
//  STEP 3: ask an LLM to plan the weekend
//  puter.ai.chat sends your prompt to a hosted model. The first call
//  opens a Puter sign-in window; after that you stay signed in.
//  Docs: https://docs.puter.com/AI/chat/
// =====================================================================
async function askAI(weather, events) {
  const prompt = `
You are a friendly local guide in ${CITY.name}.
Here is the weekend weather (JSON): ${JSON.stringify(weather)}
Here are cultural events this weekend (JSON): ${JSON.stringify(events)}

Pick the 3 best events for this weekend. If rain is likely, prefer indoor events.
Answer in English, ONLY with JSON in this shape:
{"summary": "one sentence about the weekend weather",
 "umbrella": true or false,
 "picks": [{"name": "...", "day": "Saturday or Sunday", "where": "...", "why": "one short reason"}]}`;

  console.log("PROMPT", prompt);
  const response = await puter.ai.chat(prompt);   // <- the AI request
  const text = response.message.content;
  console.log("AI answer", text);

  const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return JSON.parse(json);
}

// ---- Helpers --------------------------------------------------------
function describeWeather(code) {
  if (code === 0) return "☀️ Clear";
  if (code <= 3) return "⛅ Cloudy";
  if (code <= 48) return "🌫️ Fog";
  if (code <= 67) return "🌧️ Rain";
  if (code <= 77) return "❄️ Snow";
  if (code <= 82) return "🌦️ Showers";
  return "⛈️ Storm";
}
