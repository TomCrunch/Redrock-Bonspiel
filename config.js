// ============================================================
//  REDROCK BONSPIEL — event settings
//  Edit the values below, commit, and the site updates.
// ============================================================
window.BONSPIEL_CONFIG = {
  // Paste your Google Apps Script "Web app" URL here (see README.md).
  // Leave it empty to run the site in DEMO mode (data stays in your browser only).
  apiUrl: "script.google.com/macros/s/AKfycbzRmmbVlJTRzjK7kv6UJhLBNdyDTQxuKUCrECAs0Lne3IHGINyvfgx3cDl5Q7YNJRXy/exec",

  eventName: "Redrock Bonspiel",
  year: "2027",
  dates: "January 2027 — exact dates TBA",
  venue: "8711 Summit Ave - Out Back on The Lake",
  contact: "Rachel & Anthony Cecko or Tommy Curry", // e.g. "tom@example.com" — shown on the page if filled in

  tagline: " Hot Rocks, cold beer, and good times on the ice.",
  about:
    "A double-knockout bonspiel for 16 teams. Every team is guaranteed at least two games — " +
    "lose once and you drop to the B side, lose twice and you're out. " +
    "The A-side and B-side champions meet in the final.",

  maxTeams: 16,

  // true  = if the B-side champ wins the final, a second deciding game is played (classic double elimination)
  // false = the final is a single game
  finalResetGame: true,
};
