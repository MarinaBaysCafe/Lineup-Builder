# Lineup Builder

Plain HTML, CSS and JS (ES modules). No build step. Each account has its own private lineups.

## Firebase setup
1. Authentication > Sign-in method: enable **Email/Password** and **Google**.
2. Authentication > Settings > Authorized domains: add `yourusername.github.io`.
3. Firestore Database: create it, then Rules: paste `firestore.rules` and Publish.

## Run and deploy
Local: `python3 -m http.server`, then open http://localhost:8000
Deploy: push to GitHub, then Settings > Pages > `main` / root.

## Copy and reuse
- **Copy day**, then tap each day to paste. **Done** or Esc stops.
- **Copy week**, move to another week, **Paste here**.
- **Repeat last week** copies the previous week in one tap.
- **Saved weeks** keeps named lineups to reuse.

Pasting never empties a day, skips closed days, and has Undo.

## Data
```
users/{uid}                    staff, shifts, legend, closedDow, templates
users/{uid}/months/{YYYY-MM}   schedule, days, todo, notes
```
