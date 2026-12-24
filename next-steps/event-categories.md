# Next step: category buttons

**Goal:** buttons like 🎵 Music or 🖼️ Exhibitions. Tap one, and both the list and the AI use only those events.

## The catch

The Barcelona agenda has category columns (`secondary_filters_name`), but they are empty. We have to work out the category ourselves. Two ways:

| | Keywords in the name | Ask the AI |
| --- | --- | --- |
| How | Look for words like "concert" or "exposició" | Send the names, get a category for each |
| Good | Instant, free, easy to debug | Understands names with no obvious keyword |
| Bad | Misses some events and gets some wrong | Slower, and needs the Puter sign-in first |

Start with keywords. The event names are in Catalan, so the keywords are too.

## 1. `app.js`: give every event a category

Add this above `getEvents()`. The first match wins, so the order matters:

```js
const CATEGORIES = {
  "🖼️ Exhibitions": ["exposici", "museu", "col·lecció", "fotografi", "mostra"],
  "🛠️ Talks & workshops": ["taller", "curs", "conferència", "xerrada", "visita", "itinerari"],
  "🎵 Music": ["concert", "música", "jazz", "orquestra", "coral", "òpera", "festival"],
  "🎭 Stage": ["teatre", "espectacle", "dansa", "circ", "màgia", "musical", "ballet"],
  "🎄 Christmas": ["nadal", "pessebre", "reis", "sant esteve"],
};

function categoryOf(name) {
  const text = name.toLowerCase();
  const match = Object.entries(CATEGORIES).find(([, words]) => words.some((w) => text.includes(w)));
  return match ? match[0] : "✨ Other";
}
```

In `getEvents()`, change `LIMIT 40` to `LIMIT 400`, so there is something to filter. Then add one line to the object it returns:

```js
    category: categoryOf(e.name),
```

## 2. `index.html`: a place for the buttons

Add this just above the `<button id="plan"` line:

```html
<div id="filters"></div>
```

## 3. `ui.js`: draw the buttons and filter

Add this above `start()`:

```js
let SHOWN = [];

function showEvents(category) {
  SHOWN = category === "All" ? EVENTS : EVENTS.filter((e) => e.category === category);
  $("events-count").textContent = `${SHOWN.length} events found for this weekend.`;
  $("events").innerHTML = SHOWN.map((e) => `<li><b>${esc(e.name)}</b><br><span class="muted">${esc(e.from)} to ${esc(e.to)} · ${esc(e.where)}</span></li>`).join("");
  const names = ["All", ...new Set(EVENTS.map((e) => e.category))];
  $("filters").innerHTML = names.map((n) => `<button class="chip${n === category ? " on" : ""}">${esc(n)}</button>`).join("");
  document.querySelectorAll(".chip").forEach((b) => (b.onclick = () => showEvents(b.textContent)));
}
```

In `start()`, replace the two lines that set `events-count` and `events` with:

```js
    showEvents("All");
```

In the `plan` click handler, send only what is on screen, up to 40 events so the prompt stays small:

```js
    const plan = await askAI(WEATHER, SHOWN.slice(0, 40));
```

## 4. `style.css`: make them look like chips

```css
.chip { width: auto; padding: 6px 12px; margin: 0 6px 6px 0; font-size: .85rem; background: white; color: var(--plum); border: 1px solid var(--plum); }
.chip.on { background: var(--plum); color: white; }
```

## Check it

- Each button changes the list and the number of events.
- Pick 🎵 Music, press the AI button, and check that all 3 picks are music.
- Open "✨ Other". Which keyword would move some of those events to the right place?
