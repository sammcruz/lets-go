# Let's Go

A tiny AI app for the **Intro to AI Engineering** workshop. It shows the weekend forecast for Barcelona and the city's cultural agenda, then asks an LLM to pick the 3 best plans for the weather.

It is plain HTML and JavaScript. No build step, no server and **no API keys in the code**.

## How it works

All the code you need to read is in [`app.js`](app.js):

| Step | Function | Request | Key needed |
| --- | --- | --- | --- |
| 1. Weather | `getWeather()` | `GET` [Open-Meteo](https://open-meteo.com/en/docs) forecast | No |
| 2. Events | `getEvents()` | `GET` [Barcelona Open Data, Agenda cultural](https://opendata-ajuntament.barcelona.cat/data/en/dataset/agenda-cultural), with SQL in the URL | No |
| 3. AI | `askAI()` | `puter.ai.chat(prompt)` via [Puter.js](https://docs.puter.com/) | No: you sign in to a free Puter account the first time |

`ui.js` draws the page. You don't need to change it.

## Before the workshop

1. Create a free [GitHub](https://github.com) account.
2. Install [VS Code](https://code.visualstudio.com/) and [Git](https://git-scm.com/downloads).
3. Create a free [Puter](https://puter.com) account (used for the AI step).

## Get your own copy

1. On this repo, click **Use this template** (or **Fork**) to copy it to your account.
2. In your copy: **Settings > Pages > Build and deployment > Deploy from a branch**, choose `main` and `/ (root)`, then Save.
3. After about a minute your app is live at `https://<your-user>.github.io/<repo-name>/`.

## Run it on your laptop

```bash
git clone https://github.com/<your-user>/<repo-name>.git
cd <repo-name>
python3 -m http.server 8000
```

Open http://localhost:8000. Open the browser console (F12 or Cmd+Option+J) to see every request and answer.

Change something in `app.js`, save, refresh. When you are happy: `git add . && git commit -m "My weekend app" && git push`. Pages updates in about a minute.

## Install it on your phone

Open your Pages link on the phone, then:

- **Android (Chrome):** menu ⋮ > **Add to Home screen** / **Install app**
- **iPhone (Safari):** Share > **Add to Home Screen**

The first time you press **Plan my weekend with AI**, Puter asks you to sign in.

## Make it yours

Try these in `app.js`:

- Change the prompt: answer in Spanish or Catalan, pick only free events, plan for kids, add a restaurant idea.
- Change `LIMIT 40` in the SQL, or add `AND addresses_district_name = 'Gràcia'`.
- Add another weather field from the [Open-Meteo docs](https://open-meteo.com/en/docs), like `wind_speed_10m_max`.

## Challenge: your city

Make the app work for Madrid. You need:

- New `CITY` values: latitude `40.42`, longitude `-3.70`.
- A new `getEvents()` that calls Madrid's open agenda (free, no key):
  `https://datos.madrid.es/dataset/300107-0-agenda-actividades-eventos/resource/300107-5-agenda-actividades-eventos-json/download/300107-0-agenda-actividades-eventos.json`
- Hints: the events are in `data["@graph"]`. Each has `title`, `dtstart`, `dtend`, `event-location`, `free`, `price`. This API has no SQL, so filter the dates in your code.

Solution: [`solutions/madrid.js`](solutions/madrid.js).

Other cities: search for "agenda" on [datos.gob.es](https://datos.gob.es) or your city's open data portal.

## Data and licences

- Weather: [Open-Meteo](https://open-meteo.com/), free for non-commercial use.
- Events: Ajuntament de Barcelona and Ayuntamiento de Madrid open data, CC BY 4.0.
