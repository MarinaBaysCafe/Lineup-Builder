# Lineup Builder

Plain HTML, CSS and JS (ES modules). No build step.

## Structure
```
index.html
css/styles.css
assets/logo.png
js/
  app.js                    wiring: state, events, tabs
  print.js                  letter landscape week and month sheets: Save PNG and Print
  store.js                  state + actions (staff, shifts, setDay, copyWeek)
  config.js                 default shifts, storage key
  auth.js                   Firebase email/password sign-in
  firebase.js               shared Firebase init
  utils.js                  dates, time formatting, escaping
  adapters/
    localAdapter.js         localStorage (active)
    firestoreAdapter.js     Firestore (stub, swap in later)
  views/
    calendar.js             week + month rendering
    staff.js                staff + shift defaults
    lineup.js               day lineup dialog
```
Data: `{ staff:[{id,name}], shifts:[{id,label,start,end}], schedule:{ "YYYY-MM-DD":[{staffId,shiftId,start,end}] } }`

## Run locally
ES modules need a server: `python3 -m http.server`, then open http://localhost:8000

## Deploy
Push to GitHub, then Settings > Pages > Deploy from branch > `main` / root.

## Add Firestore
Fill the config in `js/adapters/firestoreAdapter.js`, then swap the import in `js/app.js`.
The store only calls `load()` and `save()`.

## Firebase setup
1. Authentication > Sign-in method: enable Email/Password.
2. Authentication > Users: add each person who may edit (no public sign-up in the app).
3. Firestore > Rules: paste `firestore.rules`, put those same emails in the allowlist, Publish.
4. Authentication > Settings > Authorized domains: add `yourusername.github.io`.
