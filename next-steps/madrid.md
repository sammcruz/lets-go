# Next step: make it work for Madrid

The weather request works for any city: you only change the coordinates. The events request is different, because each city publishes its agenda in its own way.

## What you need

- New `CITY` values: latitude `40.42`, longitude `-3.70`.
- A new `getEvents()` that calls Madrid's open agenda (free, no key):
  `https://datos.madrid.es/dataset/300107-0-agenda-actividades-eventos/resource/300107-5-agenda-actividades-eventos-json/download/300107-0-agenda-actividades-eventos.json`

## Hints

- The events are in `data["@graph"]`.
- Each event has `title`, `dtstart`, `dtend`, `event-location`, `free` and `price`.
- This API has no SQL. It returns the whole agenda (about 2.5 MB), so filter the dates in your code.
- The footer in `index.html` credits Barcelona. Change it to Ayuntamiento de Madrid (CC BY 4.0).

## Solution

<details>
<summary>Show the code</summary>

In `app.js`, replace `CITY`, `BCN_AGENDA` and `getEvents()` with this:

```js
const CITY = {
  name: "Madrid",
  latitude: 40.42,
  longitude: -3.70,
  timezone: "Europe/Madrid",
};

// Madrid Open Data: "Agenda de actividades y eventos" (free, no key, CC BY 4.0)
// https://datos.gob.es/en/catalogo/l01280796-agenda-de-actividades-y-eventos1
// This API has no SQL: it returns the whole agenda (about 2.5 MB), so we filter in our code.
const MADRID_AGENDA =
  "https://datos.madrid.es/dataset/300107-0-agenda-actividades-eventos/resource/300107-5-agenda-actividades-eventos-json/download/300107-0-agenda-actividades-eventos.json";

async function getEvents(dates) {
  console.log("GET", MADRID_AGENDA);
  const response = await fetch(MADRID_AGENDA);
  console.log("status", response.status);
  const data = await response.json();
  console.log("events", data);

  return data["@graph"]
    .filter((e) => e.dtstart.slice(0, 10) <= dates.sunday && (e.dtend || e.dtstart).slice(0, 10) >= dates.saturday)
    .slice(0, 40)
    .map((e) => ({
      name: e.title,
      from: e.dtstart.slice(0, 10),
      to: (e.dtend || e.dtstart).slice(0, 10),
      where: e["event-location"] || "",
      price: e.free ? "free" : e.price,
      time: e.time,
    }));
}
```

</details>

## Other cities

Search for "agenda" on [datos.gob.es](https://datos.gob.es) or on your city's open data portal.
