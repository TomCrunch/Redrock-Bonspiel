# Redrock Bonspiel 2027

Team registration and a live double-knockout bracket. It runs as a static site on GitHub Pages, and registrations and results are saved in a Google Sheet you own.

## What's here

| File | What it does |
|---|---|
| `index.html`, `styles.css` | The page |
| `config.js` | **Edit this.** Event dates, venue, sign-up deadline, contact, and the Google Sheet link |
| `app.js` | Registration, team list, organizer tools |
| `bracket.js` | Double-knockout logic (A side, B side, final with optional "if needed" game) |
| `google-apps-script/Code.gs` | Backend code you paste into the Google Sheet |

When `apiUrl` in `config.js` is empty, the site runs in **demo mode**. Data is kept only in your browser and the organizer PIN is `1234`.

## Setup (about 10 minutes)

### 1. Google Sheet backend
1. Create a new Google Sheet (name it something like "Redrock Bonspiel 2027").
2. **Extensions → Apps Script**. Delete the starter code, paste in all of `google-apps-script/Code.gs`, and save.
3. Choose `setup` in the function dropdown and click **Run**. Approve the permissions. This creates the **Teams** and **Results** tabs.
4. **Project Settings (gear icon) → Script properties**:
   - `ADMIN_PIN`: your organizer PIN (replace `change-me`)
   - `MAX_TEAMS`: `16` (change it if needed)
5. **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Copy the Web app URL (it ends in `/exec`).

### 2. Website
1. Paste that URL into `apiUrl` in `config.js`, and fill in the dates, venue, and sign-up deadline (`signupBy`, for example `"2027-01-31"`). The deadline is only shown on the page. Registration stays open until you close it in Organizer tools.
2. Push these files to a GitHub repo (for example `TomCrunch/Redrock-Bonspiel`).
3. **Settings → Pages → Deploy from branch → main / root**. The site will be at `https://tomcrunch.github.io/Redrock-Bonspiel/`.

> If you change `Code.gs` later, use **Deploy → Manage deployments → Edit → New version**. This keeps the same URL.

## Running the bonspiel

1. Teams sign up on the site. Each entry adds a row to the **Teams** tab, which you can also edit directly.
2. Click **Organizer sign-in** at the bottom of the page and enter your PIN. From there you can:
   - remove a team, before the draw
   - close or reopen registration
   - **Make the draw**, which randomly seeds every team and closes registration. Undoing the draw clears all seeds and results.
3. During the event, tap the winning team in any game and add an optional score such as `7-4`. Later games fill in automatically. Tap a game again to fix or clear a result.

Visitors' pages refresh every minute. They can also tap **Refresh**.

## Notes
- No emails or phone numbers are collected. The site stores only team names and player names, and anyone can see them.
- To play the final as a single game, set `finalResetGame: false` in `config.js`.
- For a field other than 16 teams, change `MAX_TEAMS` in the script properties and `maxTeams` in `config.js`. Byes are handled automatically.
