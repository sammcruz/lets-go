# Let's Go, phase 2

Tell it what you feel like doing in Barcelona, in your own words. It reads the city's whole agenda, the weather and the opening hours, and picks for you.

**Try it:** https://sammcruz.github.io/lets-go/phase-2/

This is what [Let's Go](../README.md), a tiny weekend app, can grow into. It is still plain HTML, CSS and JavaScript: no build step, no server of our own and **no API keys in the code**.

## What's new

| | Phase 1 | Phase 2 |
| --- | --- | --- |
| **Dates** | Weekend | Today, tomorrow, next 2 days, weekend, next 7 days, or your own dates |
| **Events** | 40 | All of them |
| **Opening hours** | Not checked | Read from the agenda. The AI only gets events that are open |
| **Choosing** | One button | Categories, free only, near me, and your own words |
| **Language** | English | English, Spanish and Catalan, including the AI's answer |
| **AI** | One model | Ask a second model and compare |
| **AI mistakes** | Shown as they come | Every pick is checked: real event, right date, open |
| **Afterwards** | | Map, calendar, and a share link that needs no login |
| **Busy server** | Error | Tries again, and keeps the last agenda on your phone |

## How it works

| File | What it does |
| --- | --- |
| [`data.js`](data.js) | Gets the weather and events, works out dates, categories and prices |
| [`hours.js`](hours.js) | Turns "De dimarts a diumenge. Tancat 25 desembre" into open, closed or "check" |
| [`ai.js`](ai.js) | Writes the prompt, asks the model, checks its answer |
| [`ui.js`](ui.js) | Draws the screen |
| [`i18n.js`](i18n.js) | Every text, in three languages |

### Why code reads the hours, not only the AI

A model can misread a long list of dates, and you can't test it easily. So plain code decides what is open, and the AI does what it is good at: understanding what you feel like doing. The tests in [`tests/`](tests/index.html) use real sentences from the agenda.

When the hours aren't clear, for example on a public holiday, the event shows "Check the hours" and the AI never sees it.

## Design

- **Glass, used carefully.** The surfaces are translucent and dark enough to keep the text readable. Only the writing box has a real blur, because blur is slow on phones. If your device asks for less transparency or less motion, the app follows.
- **The sky changes** with the forecast for the day you choose.
- **The writing box stays at the bottom**, within reach of your thumb.

## Run it on your laptop

```bash
cd phase-2
python3 -m http.server 8000
```

Open http://localhost:8000. The tests are at http://localhost:8000/tests/.

## Good to know

- The AI step asks you to sign in to a free [Puter](https://puter.com) account, and uses that account's allowance.
- Categories come from words in the event name, because the agenda's own category columns are empty. Some events land in the wrong one.
- "Near me" calculates distances on your device. Your position isn't sent anywhere, but if it is on, the AI sees how far each event is.
- A shared link contains the plan itself. Nothing is stored on a server.

## Data and licences

- Weather: [Open-Meteo](https://open-meteo.com/), free for non-commercial use.
- Events: Ajuntament de Barcelona [open data](https://opendata-ajuntament.barcelona.cat/data/en/dataset/agenda-cultural), CC BY 4.0.
