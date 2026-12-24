# Next steps

Ideas to make the app better, roughly from most useful to most ambitious. None of them is built yet.

**With a full guide:** [Category buttons](event-categories.md) · [Make it work for Madrid](madrid.md)

## Better answers

**1. Only suggest events that are open.** *Medium.*
An event can run from October to March and still be closed on Saturday. The app doesn't check, so the AI can suggest a closed exhibition. The dataset has a `timetable` column with opening days, hours and prices, as HTML text in Catalan.
How: add `timetable` to the `SELECT`, remove the tags with `.replace(/<[^>]+>/g, " ")`, add the text to each event, and tell the AI: "Only pick events that are open on that day. Say the price."

**2. Use all the events.** *Easy.*
A weekend can have more than 300 events, but the app reads 40, starting with the most recent. Long exhibitions never appear. Raise `LIMIT`, then choose what to send to the AI: a [category](event-categories.md), a district, or a random 40. Sending everything makes a very long prompt.

**3. Tell the AI what you like.** *Easy.*
Add a text box ("with kids", "free", "I love jazz") and put its text in the prompt.

**4. Check the AI's picks.** *Easy, and a good AI engineering habit.*
A model can invent an event. After `askAI()`, keep only the picks whose `name` exists in the event list, and show a message if one was removed.

## More useful every day

**5. Today, Tomorrow, Weekend buttons.** *Medium.*
`weekendDates()` returns two dates and everything else uses them. Write one function per button that returns the dates, then call `start()` again. Rename `saturday` and `sunday` to `from` and `to` first.

**6. Near me.** *Medium.*
The dataset has `geo_epgs_4326_lat` and `geo_epgs_4326_lon`. Get the phone's position with `navigator.geolocation`, calculate the distance, and sort. A few events have no coordinates or wrong ones, so skip anything more than 50 km away.

**7. Open in maps, share, add to calendar.** *Easy.*
Link each pick to a map search with its address. Use `navigator.share()` to send the plan to a friend. A calendar event is a small `.ics` text file.

**8. Choose the language.** *Easy.*
Add a menu with English, Spanish, Catalan and Portuguese, and put the choice in the prompt in place of "Answer in English".

## Stronger app

**9. Survive a busy server.** *Medium.*
The agenda sometimes answers `503` when it gets several requests at once. Check `response.ok`, wait a second and try again, and save the last good answer in `localStorage`.

**10. Compare AI models.** *Easy.*
`puter.ai.chat(prompt, { model: "..." })` lets you choose the model. Send the same prompt to two and compare the picks, the speed and the mistakes. See the [Puter docs](https://docs.puter.com/AI/chat/).
