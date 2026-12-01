/**
 * Redrock Bonspiel — Google Sheet backend
 *
 * Paste this whole file into Extensions → Apps Script of your Google Sheet,
 * run setup() once, then Deploy → New deployment → Web app
 * (Execute as: Me · Who has access: Anyone). See README.md.
 */

const TEAMS = 'Teams';
const RESULTS = 'Results';
const TEAM_HEADERS = ['Id', 'Registered', 'Team', 'Skip', 'Third', 'Second', 'Lead', 'Seed'];
const RESULT_HEADERS = ['Game', 'WinnerId', 'Winner', 'Score', 'Updated'];

/** Run once from the Apps Script editor. Creates tabs and default settings. */
function setup() {
  const ss = SpreadsheetApp.getActive();
  [[TEAMS, TEAM_HEADERS], [RESULTS, RESULT_HEADERS]].forEach(([name, headers]) => {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('ADMIN_PIN')) p.setProperty('ADMIN_PIN', 'change-me');
  if (!p.getProperty('MAX_TEAMS')) p.setProperty('MAX_TEAMS', '16');
  if (!p.getProperty('REG_OPEN')) p.setProperty('REG_OPEN', 'true');
  Logger.log('Setup done. Now set ADMIN_PIN in Project Settings → Script properties.');
}

function doGet() {
  return json_(data_());
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const b = JSON.parse((e.postData && e.postData.contents) || '{}');
    switch (b.action) {
      case 'register': register_(b); break;
      case 'checkPin': admin_(b); break;
      case 'draw': admin_(b); draw_(); break;
      case 'undoDraw': admin_(b); undoDraw_(); break;
      case 'result': admin_(b); setResult_(b); break;
      case 'clearResult': admin_(b); clearResult_(b.matchId); break;
      case 'setRegistration': admin_(b); props_().setProperty('REG_OPEN', b.open ? 'true' : 'false'); break;
      case 'removeTeam': admin_(b); removeTeam_(b.id); break;
      default: throw new Error('Unknown action.');
    }
    return json_(data_());
  } catch (err) {
    return json_({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

// ------------------------------------------------------------------ data

function data_() {
  const teams = teams_().map(r => ({ id: r.Id, team: r.Team, skip: r.Skip, third: r.Third, second: r.Second, lead: r.Lead, seed: r.Seed ? Number(r.Seed) : null }));
  const results = {};
  rows_(RESULTS).forEach(r => { if (r.Game) results[r.Game] = { winner: r.WinnerId, score: String(r.Score || '') }; });
  return {
    ok: true,
    teams: teams,
    results: results,
    settings: {
      registrationOpen: props_().getProperty('REG_OPEN') !== 'false',
      drawMade: teams.some(t => t.seed),
      maxTeams: maxTeams_(),
    },
  };
}

function register_(b) {
  if (b.website) return; // spam trap filled in → silently ignore
  const f = {};
  ['team', 'skip', 'third', 'second', 'lead'].forEach(k => {
    f[k] = clean_(b[k]);
    if (!f[k]) throw new Error('Please fill in the team name and all four players.');
  });
  const teams = teams_();
  if (props_().getProperty('REG_OPEN') === 'false' || teams.some(t => t.Seed)) throw new Error('Registration is closed.');
  if (teams.length >= maxTeams_()) throw new Error('Sorry, the bonspiel is full.');
  if (teams.some(t => String(t.Team).toLowerCase() === f.team.toLowerCase())) throw new Error('That team name is already taken.');
  sheet_(TEAMS).appendRow(['t' + Utilities.getUuid().slice(0, 8), new Date(), text_(f.team), text_(f.skip), text_(f.third), text_(f.second), text_(f.lead), '']);
}

function draw_() {
  const sh = sheet_(TEAMS);
  const n = sh.getLastRow() - 1;
  if (n < 2) throw new Error('You need at least 2 teams for a draw.');
  const seeds = [];
  for (let i = 1; i <= n; i++) seeds.push(i);
  for (let i = seeds.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [seeds[i], seeds[j]] = [seeds[j], seeds[i]]; }
  sh.getRange(2, 8, n, 1).setValues(seeds.map(s => [s]));
  clearAllResults_();
  props_().setProperty('REG_OPEN', 'false');
}

function undoDraw_() {
  const sh = sheet_(TEAMS);
  const n = sh.getLastRow() - 1;
  if (n > 0) sh.getRange(2, 8, n, 1).clearContent();
  clearAllResults_();
}

function setResult_(b) {
  const id = String(b.matchId || '');
  if (!/^(W\d+-\d+|L\d+-\d+|GF[12])$/.test(id)) throw new Error('Unknown game.');
  const team = teams_().find(t => t.Id === b.winner);
  if (!team) throw new Error('Unknown team.');
  const score = clean_(b.score).slice(0, 20);
  const sh = sheet_(RESULTS);
  const row = findRow_(sh, id);
  const values = [[id, team.Id, text_(String(team.Team)), text_(score), new Date()]];
  if (row) sh.getRange(row, 1, 1, 5).setValues(values);
  else sh.appendRow(values[0]);
}

function clearResult_(id) {
  const sh = sheet_(RESULTS);
  const row = findRow_(sh, String(id || ''));
  if (row) sh.deleteRow(row);
}

function removeTeam_(id) {
  if (teams_().some(t => t.Seed)) throw new Error('Undo the draw before removing teams.');
  const sh = sheet_(TEAMS);
  const row = findRow_(sh, String(id || ''));
  if (row) sh.deleteRow(row);
}

// ------------------------------------------------------------------ helpers

function admin_(b) {
  const pin = props_().getProperty('ADMIN_PIN');
  if (!pin || pin === 'change-me') throw new Error('Set ADMIN_PIN in the Apps Script project settings first.');
  if (String(b.pin || '') !== pin) throw new Error('Wrong organizer PIN.');
}

function clean_(v) {
  let s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 40);
  return s;
}

// Leading apostrophe = store as plain text, so "7-4" isn't turned into a date and "=..." isn't a formula.
function text_(s) {
  return s ? "'" + s : '';
}

function props_() { return PropertiesService.getScriptProperties(); }
function maxTeams_() { return Number(props_().getProperty('MAX_TEAMS') || 16); }
function sheet_(name) { return SpreadsheetApp.getActive().getSheetByName(name); }

function rows_(name) {
  const sh = sheet_(name);
  if (!sh || sh.getLastRow() < 2) return [];
  const vals = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  const head = vals.shift();
  return vals.filter(r => r[0] !== '').map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
function teams_() { return rows_(TEAMS); }

function findRow_(sh, key) {
  if (sh.getLastRow() < 2) return 0;
  const col = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  const i = col.findIndex(r => String(r[0]) === key);
  return i === -1 ? 0 : i + 2;
}

function clearAllResults_() {
  const sh = sheet_(RESULTS);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
