# Workouts

Strength and core workouts with a timer: what you are doing now, the rest
countdown, and the movement coming up.

- `plan.js` holds every workout: dates, sets, loads, hold times.
- `music.js` is the Spotify remote (needs a client ID from the Spotify developer dashboard).
- `index.html` is the app. Loads, reps, hold times and rest lengths changed in
  the app are saved on that phone only.
- `sw.js` keeps a copy of the app on the phone so it opens with no signal. The
  network always goes first, so a change to `plan.js` shows the next time the app
  is opened with signal. Any new file the app needs has to be added to its list.

Built to be installed on an iPhone home screen: open the page in Safari, then
Share → Add to Home Screen.
