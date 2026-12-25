// =====================================================================
//  SCREEN: draws everything and reacts to taps
// =====================================================================
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const remember = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const recall = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

const state = {
  lang: TEXT[recall("lang")] ? recall("lang") : TEXT[navigator.language.slice(0, 2)] ? navigator.language.slice(0, 2) : "en",
  when: "today", custom: [today(), today()], cat: "all", free: false,
  me: null, shown: 12, events: [], loaded: null, loading: true, error: false, old: false,
  weather: {}, plan: null, thinking: false, planError: null, wish: "", model: 0, shared: false,
};
const t = () => TEXT[state.lang];
const range = () => rangeFor(state.when, state.custom);
const dates = () => datesBetween(range());
const dayName = (iso, style = "short") => new Date(iso + "T12:00Z").toLocaleDateString(t().locale, { weekday: style, day: "numeric", month: "short", timeZone: "UTC" });

// ---- Which events are on screen -------------------------------------
function openDays(e) {
  return dates().map((d) => ({ date: d, ...dayStatus(e, d) })).filter((d) => d.state !== "closed");
}
function visible({ ignoreCat = false } = {}) {
  const list = state.events.map((e) => ({ e, open: openDays(e) })).filter(({ e, open }) =>
    open.length && (ignoreCat || ((state.cat === "all" || e.cats.includes(state.cat)) && (!state.free || e.price === 0))));
  if (state.me) list.forEach((x) => (x.km = x.e.at ? distanceKm(state.me, x.e.at) : Infinity));
  const clear = (x) => (x.open.some((d) => d.state === "open") ? 0 : 1);
  // nearest first, or: clear hours first, then what ends soonest (last chance)
  return list.sort((a, b) => (state.me ? a.km - b.km : clear(a) - clear(b) || a.e.to.localeCompare(b.e.to)));
}

// ---- Drawing ---------------------------------------------------------
function drawAll() {
  document.documentElement.lang = state.lang;
  const x = t();
  $("tagline").textContent = x.tagline;
  $("when-title").textContent = x.when; $("cat-title").textContent = x.what;
  $("from-label").textContent = x.from; $("to-label").textContent = x.to;
  $("wish").placeholder = x.wish; $("wish").setAttribute("aria-label", x.wish); $("go-label").textContent = x.go;
  $("footer").textContent = x.footer; $("more").textContent = x.more;
  $("langs").innerHTML = Object.keys(TEXT).map((l) => `<button data-lang="${l}" aria-pressed="${l === state.lang}">${l.toUpperCase()}</button>`).join("");
  drawWhen(); drawWeather(); drawEvents(); drawPlan();
}

function drawWhen() {
  $("when").innerHTML = ["today", "tomorrow", "two", "weekend", "week", "custom"]
    .map((w) => `<button class="chip" data-when="${w}" aria-pressed="${w === state.when}">${w === "custom" ? "📅 " : ""}${esc(t()[w])}</button>`).join("");
  $("custom").hidden = state.when !== "custom";
  $("from").min = $("to").min = today();
  $("to").max = addDays(state.custom[0], 30);
  [$("from").value, $("to").value] = state.custom;
}

function drawWeather() {
  const days = dates().filter((d) => state.weather[d]);
  $("weather").classList.toggle("many", days.length > 2);
  $("weather").innerHTML = days.map((d) => {
    const w = state.weather[d], s = sky(w.code);
    return `<div class="glass day"><span class="icon" aria-hidden="true">${s.icon}</span><div><b>${esc(dayName(d))}</b>
      <span class="temp">${w.max}°<small> / ${w.min}°</small></span><small>💧 ${w.rain ?? "?"}% ${esc(t().rain)}</small></div></div>`;
  }).join("") || (Object.keys(state.weather).length ? `<p class="note">${esc(t().noWeather)}</p>` : "");
  if (days[0]) document.body.dataset.sky = sky(state.weather[days[0]].code).mood;
}

function hoursLine(open) {
  const clear = open.filter((d) => d.state === "open");
  if (!clear.length) return `<span class="tag warn">⏱ ${esc(t().check)}</span>`;
  const label = clear[0].hours.label.split(", ").slice(0, 2).join(", ");
  if (dates().length === 1) return `<span class="tag">🕐 ${esc(label)}</span>`;
  const when = clear.length > 1 ? t().days(clear.length) : dayName(clear[0].date);
  return `<span class="tag">🕐 ${esc(when)} · ${esc(label)}</span>`;
}
function priceTag(e) {
  return e.price === null ? "" : `<span class="tag ${e.price === 0 ? "free" : ""}">${e.price === 0 ? esc(t().freeTag) : e.price.toLocaleString(t().locale) + " €"}</span>`;
}
const iconOf = (e) => (CATEGORIES[e.cats[0]] || { icon: "✨" }).icon;
const place = (e) => [e.street, e.area].filter(Boolean).join(" · ");
const mapUrl = (e) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(e.at && !e.street ? e.at.join(",") : `${e.street || e.name}, ${CITY.name}`);

function drawEvents() {
  const x = t();
  if (state.loading) {
    $("cats").innerHTML = ""; $("note").textContent = ""; $("more").hidden = true;
    $("count").textContent = x.loading;
    $("events").innerHTML = `<div class="glass skeleton"></div>`.repeat(6);
    return;
  }
  if (state.error) {
    $("cats").innerHTML = ""; $("note").textContent = ""; $("more").hidden = true;
    $("count").textContent = x.eventsError;
    $("events").innerHTML = `<button class="chip" id="retry">↻ ${esc(x.retry)}</button>`;
    return;
  }
  const everything = visible({ ignoreCat: true }), list = visible();
  const inCat = (c) => everything.filter(({ e }) => (c === "all" || e.cats.includes(c)) && (!state.free || e.price === 0));
  const n = (c) => inCat(c).filter(({ open }) => open.some((d) => d.state === "open")).length;
  const cats = ["all", ...Object.keys(CATEGORIES), "other"].filter((c) => c === "all" || c === state.cat || inCat(c).length);
  $("cats").innerHTML = `<button class="chip" data-free aria-pressed="${state.free}">🆓 ${esc(x.free)}</button>` +
    cats.map((c) => `<button class="chip" data-cat="${c}" aria-pressed="${c === state.cat}">${(CATEGORIES[c] || { icon: "✨" }).icon} ${esc(x[c])} <small>${n(c)}</small></button>`).join("");

  const unclear = list.filter(({ open }) => open.every((d) => d.state === "check")).length;
  $("count").textContent = x.count(list.length - unclear);
  $("note").textContent = [state.old && x.old, unclear && x.checkNote(unclear)].filter(Boolean).join(" ");
  $("near").innerHTML = `📍 ${esc(x.near)}`; $("near").setAttribute("aria-pressed", !!state.me);
  $("events").innerHTML = list.slice(0, state.shown).map(({ e, open, km }) => `
    <a class="glass card" href="${esc(mapUrl(e))}" target="_blank" rel="noopener">
      <span class="tile" aria-hidden="true">${iconOf(e)}</span>
      <div><h3>${esc(e.name)}</h3><p>${esc(place(e))}${km < 99 ? ` · ${km.toFixed(1)} km` : ""}</p>
      <div class="tags">${hoursLine(open)}${priceTag(e)}</div></div>
    </a>`).join("") || `<p class="note">${esc(x.empty)}</p>`;
  $("more").hidden = list.length <= state.shown;
}

function drawPlan() {
  const x = t(), p = state.plan;
  if (state.thinking) {
    $("plan").innerHTML = `<div class="glass thinking"><span class="orb" aria-hidden="true"></span><div><b>${esc(x.thinking(state.thinking))}</b>${state.wish ? `<p>“${esc(state.wish)}”</p>` : ""}<small>${esc(x.signIn)}</small></div></div>`;
  } else if (state.planError) {
    $("plan").innerHTML = `<div class="glass thinking"><div><b>${esc(x.aiError)}</b><p>${esc(state.planError)}</p><button class="chip" data-again>↻ ${esc(x.retry)}</button></div></div>`;
  } else if (p) {
    $("plan").innerHTML = `
      <div class="plan-head"><h2>${esc(state.shared ? x.shared : x.picks)}</h2>${p.model ? `<small>${esc(x.by(p.model, p.seconds))}</small>` : ""}</div>
      ${state.wish && !state.shared ? `<p class="quote">“${esc(state.wish)}”</p>` : ""}
      <p class="summary">${esc(p.picks.length ? p.summary : p.summary || x.noPicks)}</p>
      <div class="picks">${p.picks.map((k, i) => {
        const s = dayStatus(k.event, k.date);
        return `<article class="glass pick">
          <div class="pick-top"><span class="tile" aria-hidden="true">${iconOf(k.event)}</span><b>${esc(dayName(k.date, "long"))}</b></div>
          <h3>${esc(k.event.name)}</h3><p class="why">${esc(k.why)}</p><p>${esc(place(k.event))}</p>
          <div class="tags">${s.state === "open" ? `<span class="tag">🕐 ${esc(s.hours.label)}</span>` : `<span class="tag warn">⏱ ${esc(x.check)}</span>`}${priceTag(k.event)}</div>
          <div class="actions"><a href="${esc(mapUrl(k.event))}" target="_blank" rel="noopener">📍 ${esc(x.map)}</a><button data-ics="${i}">📅 ${esc(x.calendar)}</button></div>
        </article>`;
      }).join("")}</div>
      ${p.dropped ? `<p class="note">${esc(x.dropped(p.dropped))}</p>` : ""}
      <div class="chips">${p.picks.length ? `<button class="chip" data-share>🔗 ${esc(x.share)}</button>` : ""}${state.shared ? "" : `<button class="chip" data-second>🤖 ${esc(x.second)}</button>`}</div>`;
  } else {
    $("plan").innerHTML = `<div class="glass hero"><h2>${esc(x.heroTitle)}</h2><p>${esc(x.heroText)}</p>
      <div class="chips wrap">${x.ideas.map((i) => `<button class="chip" data-idea="${esc(i)}">${esc(i)}</button>`).join("")}</div></div>`;
  }
}

function toast(text) {
  $("toast").textContent = text; $("toast").classList.add("on");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => $("toast").classList.remove("on"), 2500);
}

// ---- Loading ---------------------------------------------------------
// We load a week at once: today, tomorrow and the weekend are then instant.
async function loadEvents() {
  const need = range(), week = [today(), addDays(today(), 6)];
  const want = need[0] >= week[0] && need[1] <= week[1] ? week : need;
  const key = want.join();
  if (state.loaded === key) return drawEvents();
  state.loading = true; state.error = false; state.wanted = key; drawEvents();
  try {
    const { events, old } = await getEvents(...want);
    if (state.wanted !== key) return;            // the person already chose other dates
    Object.assign(state, { events, old, loaded: key, loading: false });
  } catch (err) {
    if (state.wanted !== key) return;
    console.error(err);
    Object.assign(state, { events: [], loaded: null, loading: false, error: true });
  }
  drawEvents();
}

const forgetLink = () => location.hash && history.replaceState(null, "", location.pathname);
function changed() {
  forgetLink();
  state.shown = 12;
  if (!state.thinking) { state.plan = null; state.planError = null; state.shared = false; }
  drawWhen(); drawWeather(); drawPlan(); loadEvents();
}

// ---- Asking the AI ---------------------------------------------------
async function plan() {
  if (state.thinking || state.loading || state.error) return;
  // events with the fewest open days first, so a cut never drops the special ones
  const events = visible().filter(({ open }) => open.some((d) => d.state === "open")).sort((a, b) => a.e.to.localeCompare(b.e.to)).slice(0, 500).map(({ e }) => e);
  if (!events.length) return toast(t().noOpen);
  const input = { events, dates: dates(), weather: state.weather, wish: state.wish, lang: state.lang, me: state.me };
  Object.assign(state, { thinking: events.length, plan: null, planError: null, shared: false });
  forgetLink(); $("go").disabled = true; drawPlan();
  $("plan").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  try {
    state.plan = await askAI(input, MODELS[state.model]);
  } catch (err) {
    console.error(err);
    state.planError = err?.message || err?.error?.message || String(err?.error || err);
  }
  state.thinking = false; $("go").disabled = false; drawPlan();
}

// ---- Share: the plan travels inside the link, no server and no login --
const toLink = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromLink = (s) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))));

async function share() {
  const [f, to] = range();
  const url = location.origin + location.pathname + "#plan=" + toLink({ f, t: to, s: state.plan.summary, p: state.plan.picks.map((k) => [k.event.id, k.date, k.why]) });
  if (navigator.share && matchMedia("(pointer: coarse)").matches) return navigator.share({ title: "Let's Go", url }).catch(() => {});
  try { await navigator.clipboard.writeText(url); toast(t().copied); } catch { prompt(t().share, url); }
}
async function openShared() {
  const code = location.hash.match(/^#plan=(.+)/)?.[1];
  if (!code) return false;
  try {
    const { f, t: to, s, p } = fromLink(code);
    const iso = /^\d{4}-\d\d-\d\d$/;
    if (!iso.test(f) || !iso.test(to) || to < f || to > addDays(f, 31)) return false;
    Object.assign(state, { when: "custom", custom: [f, to] });
    drawWhen(); await loadEvents(); drawWeather();
    const picks = p.slice(0, 5).flatMap(([id, date, why]) => {
      const event = state.events.find((e) => e.id === id);
      return event && iso.test(date) ? [{ event, date, why: String(why).slice(0, 400) }] : [];
    });
    if (!picks.length) toast(t().gone);
    else Object.assign(state, { shared: true, plan: { summary: String(s).slice(0, 400), picks } });
    drawPlan();
    if (state.shared) $("plan").scrollIntoView({ block: "start" });
    return true;
  } catch (err) { console.error(err); return false; }
}

function calendarFile({ event, date, why }) {
  const s = dayStatus(event, date), day = date.replace(/-/g, ""), next = addDays(date, 1).replace(/-/g, "");
  const time = (m) => `${day}T${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`;
  const safe = (v) => String(v).replace(/([\\,;])/g, "\\$1").replace(/\n/g, "\\n");
  const oneSession = s.state === "open" && s.hours.single && s.hours.start + 120 < 1440;
  const when = oneSession ? [`DTSTART;TZID=${CITY.timezone}:${time(s.hours.start)}`, `DTEND;TZID=${CITY.timezone}:${time(s.hours.start + 120)}`]
    : [`DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${next}`];
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lets Go//EN", "BEGIN:VEVENT", `UID:${event.id}-${day}@letsgo`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, ...when,
    `SUMMARY:${safe(event.name)}`, `LOCATION:${safe(`${event.street}, ${CITY.name}`)}`, `DESCRIPTION:${safe([s.hours?.label, why].filter(Boolean).join(" - "))}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = "lets-go.ics"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---- Taps ------------------------------------------------------------
document.addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.lang) { state.lang = d.lang; remember("lang", d.lang); drawAll(); }
  else if (d.when) { state.when = d.when; changed(); }
  else if (d.cat) { state.cat = d.cat; state.shown = 12; drawEvents(); }
  else if ("free" in d) { state.free = !state.free; state.shown = 12; drawEvents(); }
  else if (d.idea) { $("wish").value = state.wish = d.idea; plan(); }
  else if ("again" in d) plan();
  else if ("second" in d) { state.model = (state.model + 1) % MODELS.length; plan(); }
  else if ("share" in d) share();
  else if (d.ics) calendarFile(state.plan.picks[d.ics]);
  else if (b.id === "more") { state.shown += 24; drawEvents(); }
  else if (b.id === "retry") loadEvents();
  else if (b.id === "near") {
    if (state.me) { state.me = null; return drawEvents(); }
    navigator.geolocation.getCurrentPosition(
      (p) => { state.me = [p.coords.latitude, p.coords.longitude]; state.shown = 12; drawEvents(); },
      () => toast(t().nearOff), { timeout: 10000, maximumAge: 3e5 });
  }
});
$("ask").addEventListener("submit", (ev) => {
  ev.preventDefault(); state.wish = $("wish").value.trim(); $("wish").blur(); plan();
});
["from", "to"].forEach((id) => $(id).addEventListener("change", () => {
  let [f, to] = [$("from").value || today(), $("to").value || today()];
  if (f < today()) f = today();
  if (to < f) to = f;
  if (to > addDays(f, 30)) to = addDays(f, 30);
  state.custom = [f, to]; changed();
}));

// ---- Start -----------------------------------------------------------
drawAll();
getWeather().then((w) => { state.weather = w; drawWeather(); }).catch(console.error);
openShared().then((opened) => { if (!opened) loadEvents(); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
