// =====================================================================
//  OPENING HOURS
//  The agenda describes them as an HTML table written in Catalan, like
//  "De dimarts a diumenge i festius. Tancat 25 desembre".
//  This file turns that into: open, closed or unknown, for one date.
// =====================================================================
const DAYS = ["diumenge", "dilluns", "dimarts", "dimecres", "dijous", "divendres", "dissabte"];
const MONTHS = ["gener", "febrer", "marc", "abril", "maig", "juny", "juliol", "agost", "setembre", "octubre", "novembre", "desembre"];
const DAY = `(${DAYS.join("|")})s?`;
const MONTH = `(${MONTHS.join("|")})`;

// lower case, no accents, single spaces
const plain = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`´]/g, "'").replace(/\s+/g, " ").trim();
const monthDay = (iso) => Number(iso.slice(5, 7)) * 100 + Number(iso.slice(8, 10)); // 25 December = 1225

function isHoliday(iso) {
  if ([101, 106, 501, 624, 815, 911, 924, 1012, 1101, 1206, 1208, 1225, 1226].includes(monthDay(iso))) return true;
  const y = Number(iso.slice(0, 4)); // Good Friday and Easter Monday move every year
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  const easter = Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1);
  return [-2, 1].some((d) => new Date(easter + d * 864e5).toISOString().slice(0, 10) === iso);
}

// HTML table -> rows of plain text. Cells can cover several rows (rowspan).
function readTimetable(html) {
  if (!html) return [];
  const doc = new DOMParser().parseFromString(html, "text/html");
  const head = [...doc.querySelectorAll("th")].map((th) => th.className);
  const carry = [];
  return [...doc.querySelectorAll("tr")].filter((tr) => tr.querySelector("td")).map((tr) => {
    const cells = [...tr.children];
    const row = {};
    head.forEach((name, i) => {
      if (!carry[i] || carry[i].left === 0) {
        const td = cells.shift();
        if (td) td.querySelectorAll("p,br,li,div").forEach((el) => el.after(". "));
        const text = td ? td.textContent.replace(/\s+/g, " ").replace(/(\s*\.\s+)+/g, ". ").replace(/([,:]| i)\. /g, "$1 ").replace(/\. (?=[a-zàèéíïòóúüç\d(])/g, " ").replace(/^[. ]+|[. ]+$/g, "") : "";
        carry[i] = { text, left: td ? td.rowSpan || 1 : 1 };
      }
      carry[i].left--;
      if (carry[i].text) row[name] = carry[i].text;
    });
    return row;
  });
}

// Which dates does a text name? "del 20 desembre al 7 gener", "5 i 6 de gener"
function datesIn(text) {
  const num = (day, month) => (MONTHS.indexOf(month) + 1) * 100 + Number(day);
  const ranges = [], list = [];
  const rest = text.replace(new RegExp(`\\b(?:de|del)\\s*(?:l'|dia )?(\\d{1,2})(?:\\s*(?:de |d')?${MONTH})?(?:\\s*(?:de |del )?\\d{4})?\\s*(?:fins )?(?:al|a)\\s*(?:l'|dia )?(\\d{1,2})\\s*(?:de |d')?${MONTH}`, "g"),
    (_, d1, m1, d2, m2) => { ranges.push([num(d1, m1 || m2), num(d2, m2)]); return " "; });
  for (const [, days, month] of rest.matchAll(new RegExp(`((?:\\d{1,2}\\s*(?:,|i)?\\s*)+)(?:de |d')?${MONTH}`, "g")))
    for (const d of days.match(/\d{1,2}/g)) list.push(num(d, month));
  return { ranges, list };
}
const inRange = (md, [a, b]) => (a <= b ? md >= a && md <= b : md >= a || md <= b);

function weekdaysIn(text) {
  if (/tots els dies|cada dia|diariament/.test(text)) return [0, 1, 2, 3, 4, 5, 6];
  const found = new Set();
  const rest = text.replace(new RegExp(`\\bde ${DAY} a ${DAY}`, "g"), (_, a, b) => {
    for (let d = DAYS.indexOf(a), end = DAYS.indexOf(b); ; d = (d + 1) % 7) { found.add(d); if (d === end) break; }
    return " ";
  });
  for (const [, d] of rest.matchAll(new RegExp(`\\b${DAY}\\b`, "g"))) found.add(DAYS.indexOf(d));
  if (/caps? de setmana/.test(rest)) [6, 0].forEach((d) => found.add(d));
  if (/laborables|feiners/.test(rest)) [1, 2, 3, 4, 5].forEach((d) => found.add(d));
  return [...found];
}

// true = open, false = closed, null = the text doesn't say
function openOn(dayText, iso) {
  const md = monthDay(iso), weekday = new Date(iso + "T12:00Z").getUTCDay(), holiday = isHoliday(iso);
  const closed = [];
  let text = plain(dayText).replace(new RegExp(`\\b${DAY}(?: i ${DAY})* ?:? ?tancat`, "g"), (m) => { closed.push(m); return " "; });
  text = text.replace(/\b(excepte|tancat|tret de|llevat)[^.;)]*/g, (m) => { closed.push(m); return " "; });

  // "dilluns festius" means only the Mondays that are holidays
  let holidayWeekday = false;
  text = text.replace(new RegExp(`\\b${DAY} festius?`, "g"), (_, d) => { if (DAYS.indexOf(d) === weekday && holiday) holidayWeekday = true; return " "; });
  text = text.replace(/vigilies de festius( intersetmanals)?/g, " ");
  // in "dissabte 26 de desembre" the weekday only decorates the date, so ignore it
  const weekdaysOnly = (s) => weekdaysIn(s.replace(new RegExp(`\\b${DAY},? (?:dia )?(?=\\d)`, "g"), " "));

  for (const part of closed) {
    const { ranges, list } = datesIn(part), days = weekdaysOnly(part), hol = /festiu/.test(part);
    if (list.includes(md) || ranges.some((r) => inRange(md, r))) return false;
    if (ranges.length) continue;
    if (new RegExp(`${DAY} festiu`).test(part) ? days.includes(weekday) && holiday : days.includes(weekday) || (hol && holiday)) return false;
  }

  const { ranges, list } = datesIn(text), saysHoliday = /festiu/.test(text);
  const days = weekdaysOnly(text);
  if (list.includes(md) || holidayWeekday) return true;
  if (ranges.length && !ranges.some((r) => inRange(md, r))) return false;
  if (list.length && !ranges.length && !days.length) return false;
  if (holiday && saysHoliday) return list.length || (/intersetmanal/.test(text) && [0, 6].includes(weekday)) ? null : true;
  if (days.length) {
    if (!days.includes(weekday)) return false;
    if (holiday) return null;                       // nothing said about holidays: ask to check
    if (/primer|segon|tercer|quart|ultim|\b\d(r|n|t)\b|altern|quinzen/.test(text)) return null; // "first Sunday of the month"
    return true;
  }
  if (ranges.length) return true;
  return saysHoliday ? false : null;
}

// "de 10.00 h a 19.00 h" -> { label: "10:00-19:00", start, end } in minutes
function readHours(text) {
  const t = plain(text), T = "(\\d{1,2})(?:[.:](\\d{2})(?:\\s*h)?|\\s*h\\b)";
  const min = (h, m) => Number(h) * 60 + Number(m || 0);
  const clock = (h, m) => `${h.padStart(2, "0")}:${m || "00"}`;
  if (/\b24 hores/.test(t)) return { label: "24 h", start: 0, end: 1440 };
  const spans = [...t.matchAll(new RegExp(`${T}\\s*(?:fins )?(?:a|-)\\s*(?:les )?${T}`, "g"))];
  if (spans.length) return {
    label: spans.map((s) => `${clock(s[1], s[2])}–${clock(s[3], s[4])}`).join(", "),
    start: min(spans[0][1], spans[0][2]),
    end: Math.max(...spans.map((s) => min(s[3], s[4]) + (min(s[3], s[4]) <= min(s[1], s[2]) ? 1440 : 0))),
  };
  const times = [...t.matchAll(new RegExp(T, "g"))].filter((x) => Number(x[1]) < 24);
  if (!times.length) return null;
  const all = times.map((x) => min(x[1], x[2]));
  return { label: times.map((x) => clock(x[1], x[2])).join(", "), start: Math.min(...all), end: Math.max(...all), single: true };
}

function mergeHours(rows) {
  const list = rows.map((r) => readHours(r.hours)).filter(Boolean);
  if (!list.length) return null;
  return { label: [...new Set(list.map((h) => h.label))].join(", "), start: Math.min(...list.map((h) => h.start)), end: Math.max(...list.map((h) => h.end)), single: list.every((h) => h.single) };
}

// The answer the app uses: { state: "open" | "closed" | "check", hours }
// "check" can still have hours: the usual ones, when a holiday makes them doubtful
function statusOn(event, iso) {
  if (iso < event.from || iso > event.to) return { state: "closed" };
  const md = monthDay(iso), oneDay = event.from === event.to;
  if (event.rows.some((r) => (plain(r.description).match(/\btancat[^.;)]*/g) || []).some((c) => { const d = datesIn(c); return d.list.includes(md) || d.ranges.some((x) => inRange(md, x)); }))) return { state: "closed" };

  const rows = event.rows.filter((r) => {
    if (!r.period) return true;
    const { ranges, list } = datesIn(plain(r.period));
    return (!ranges.length && !list.length) || list.includes(md) || ranges.some((x) => inRange(md, x));
  });
  if (!rows.length) return { state: event.rows.length && !oneDay ? "closed" : "check" };

  const answers = rows.map((r) => openOn(r.weekdays, iso));
  if (rows.some((r, i) => answers[i] === true && /^tancat/.test(plain(r.hours)))) return { state: "closed" };
  if (answers.includes(true)) {
    const hours = mergeHours(rows.filter((_, i) => answers[i] === true));
    return hours ? { state: "open", hours } : { state: "check" };
  }
  if (!answers.includes(null) && !oneDay) return { state: "closed" };
  return { state: "check", hours: mergeHours(rows.filter((_, i) => answers[i] === null)) };
}
