// ============================================================
//  REDROCK BONSPIEL — event settings
//  Edit the values below, commit, and the site updates.
// ============================================================
window.BONSPIEL_CONFIG = {
  // Paste your Google Apps Script "Web app" URL here (see README.md).
  // Leave it empty to run the site in DEMO mode (data stays in your browser only).
  apiUrl: "https://script.google.com/macros/s/AKfycbzRmmbVlJTRzjK7kv6UJhLBNdyDTQxuKUCrECAs0Lne3IHGINyvfgx3cDl5Q7YNJRXy/exec",

  eventName: "Redrock Bonspiel",
  year: "2027",
  dates: "Saturday, January 16, 2027",
  venue: "8711 Summit Ave, Eden Prairie, MN - Out Back on the Lake",
  // Sign-up deadline shown on the page, as YEAR-MONTH-DAY (e.g. "2027-01-31"). Leave empty for "TBA".
  // This is display only: registration stays open until you close it in Organizer tools.
  signupBy: "2027-01-09",
  contact: "Rachel & Anthony Cecko or Tommy Curry", // shown on the page if filled in

  tagline: "Hot Rocks, cold beer, and good times on the ice.",
  about:
    "A double-knockout bonspiel for 16 teams. Every team is guaranteed at least two games — " +
    "lose once and you drop to the B side, lose twice and you're out. " +
    "The A-side and B-side champions meet in the final.",

  maxTeams: 16,

  // true  = if the B-side champ wins the final, a second deciding game is played (classic double elimination)
  // false = the final is a single game
  finalResetGame: true,
};
