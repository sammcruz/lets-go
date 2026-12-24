// Draws the page. You don't need to change this file in the workshop.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let WEATHER = [], EVENTS = [];

async function start() {
  const dates = weekendDates();
  $("city").textContent = `${CITY.name} · ${dates.saturday} to ${dates.sunday}`;

  try {
    WEATHER = await getWeather(dates);
    $("weather").innerHTML = WEATHER.map((d) => `
      <div class="card">
        <b>${new Date(d.date + "T12:00").toLocaleDateString("en-GB", { weekday: "long" })}</b>
        <div class="big">${esc(d.sky)}</div>
        <div>${Math.round(d.min)}° to ${Math.round(d.max)}°C</div>
        <div class="muted">Rain chance ${d.rain_chance ?? "?"}%</div>
      </div>`).join("");
  } catch (err) {
    $("weather").innerHTML = `<p class="error">Weather failed: ${esc(err.message)}</p>`;
  }

  try {
    EVENTS = await getEvents(dates);
    $("events-count").textContent = `${EVENTS.length} events found for this weekend.`;
    $("events").innerHTML = EVENTS.map((e) => `<li><b>${esc(e.name)}</b><br><span class="muted">${esc(e.from)} to ${esc(e.to)} · ${esc(e.where)}</span></li>`).join("");
    $("plan").disabled = false;
  } catch (err) {
    $("events-count").innerHTML = `<span class="error">Events failed: ${esc(err.message)}</span>`;
  }
}

$("plan").addEventListener("click", async () => {
  $("plan").disabled = true;
  $("plan-result").innerHTML = `<p class="muted">Asking the AI…</p>`;
  try {
    const plan = await askAI(WEATHER, EVENTS);
    $("plan-result").innerHTML = `
      <p class="summary">${plan.umbrella ? "☔ Take an umbrella. " : "🕶️ No umbrella needed. "}${esc(plan.summary)}</p>
      ${(plan.picks || []).map((p) => `
        <div class="card pick">
          <b>${esc(p.name)}</b>
          <div class="muted">${esc(p.day)} · ${esc(p.where)}</div>
          <div>${esc(p.why)}</div>
        </div>`).join("")}`;
  } catch (err) {
    $("plan-result").innerHTML = `<p class="error">AI step failed: ${esc(err.message || err.error?.message || err)}</p>`;
  }
  $("plan").disabled = false;
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
start();
