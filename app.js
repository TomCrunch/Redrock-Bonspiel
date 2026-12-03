(function () {
  const C = window.BONSPIEL_CONFIG;
  const DEMO = !C.apiUrl;
  const $ = (s) => document.querySelector(s);

  let state = { teams: [], results: {}, settings: { registrationOpen: true, drawMade: false, maxTeams: C.maxTeams } };
  let adminPin = null;
  try { adminPin = sessionStorage.getItem("rb-pin"); } catch (e) {}

  // ---------------------------------------------------------------- API
  async function apiGet() {
    if (DEMO) return Demo.data();
    const r = await fetch(C.apiUrl + "?action=data&t=" + Date.now());
    return r.json();
  }
  async function apiPost(body) {
    if (DEMO) return Demo.post(body);
    // Sent as text/plain so the browser doesn't need a CORS preflight to Google.
    const r = await fetch(C.apiUrl, { method: "POST", body: JSON.stringify(body) });
    return r.json();
  }

  // ---------------------------------------------------------------- Demo backend (browser only)
  const Demo = (() => {
    const KEY = "rb-demo-v1";
    let mem = null;
    function load() {
      if (mem) return mem;
      try { mem = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
      return (mem = mem || { teams: [], results: {}, registrationOpen: true });
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} }
    function out() {
      const d = load();
      return { ok: true, teams: d.teams, results: d.results,
        settings: { registrationOpen: d.registrationOpen, drawMade: d.teams.some((t) => t.seed), maxTeams: C.maxTeams } };
    }
    const PIN = "1234";
    return {
      data: async () => out(),
      post: async (b) => {
        const d = load();
        const admin = () => { if (b.pin !== PIN) throw new Error("Wrong organizer PIN."); };
        try {
          switch (b.action) {
            case "register": {
              if (b.website) return { ok: true };
              if (!d.registrationOpen || d.teams.some((t) => t.seed)) throw new Error("Registration is closed.");
              if (d.teams.length >= C.maxTeams) throw new Error("Sorry, the bonspiel is full.");
              if (d.teams.some((t) => t.team.toLowerCase() === b.team.trim().toLowerCase())) throw new Error("That team name is already taken.");
              d.teams.push({ id: "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                team: b.team.trim(), skip: b.skip.trim(), third: b.third.trim(), second: b.second.trim(), lead: b.lead.trim(), seed: null });
              break;
            }
            case "checkPin": admin(); break;
            case "draw": {
              admin();
              const seeds = d.teams.map((_, i) => i + 1).sort(() => Math.random() - 0.5);
              d.teams.forEach((t, i) => (t.seed = seeds[i]));
              d.results = {}; d.registrationOpen = false; break;
            }
            case "undoDraw": admin(); d.teams.forEach((t) => (t.seed = null)); d.results = {}; break;
            case "result": admin(); d.results[b.matchId] = { winner: b.winner, score: b.score || "" }; break;
            case "clearResult": admin(); delete d.results[b.matchId]; break;
            case "setRegistration": admin(); d.registrationOpen = !!b.open; break;
            case "removeTeam": admin();
              if (d.teams.some((t) => t.seed)) throw new Error("Undo the draw before removing teams.");
              d.teams = d.teams.filter((t) => t.id !== b.id); break;
            case "demoFill": {
              const names = ["Hog Line Heroes", "Pebble Pushers", "Red Rock Rollers", "Sweep Dreams", "The Hammer Time", "Button Mashers",
                "Ice Ice Babies", "Rock Steady", "Free Guard Zone", "Takeout Kings", "Sandstone Sliders", "Biter Sweet",
                "House Party", "Brush Strokes", "The Stone Cold", "Slide & Glide"];
              const first = ["Kate", "Wes", "Ann", "Bo", "Cal", "Dee", "Eli", "Fay", "Gus", "Hal", "Ivy", "Jo", "Kip", "Lu", "Max", "Ned"];
              for (const n of names) {
                if (d.teams.length >= C.maxTeams) break;
                if (d.teams.some((t) => t.team === n)) continue;
                const p = () => first[Math.floor(Math.random() * first.length)] + " " + "ABCDEFGHJKLMNPRSTW"[Math.floor(Math.random() * 18)] + ".";
                d.teams.push({ id: "t" + Math.random().toString(36).slice(2, 9), team: n, skip: p(), third: p(), second: p(), lead: p(), seed: null });
              }
              break;
            }
            default: throw new Error("Unknown action");
          }
          save();
          return out();
        } catch (e) { return { ok: false, error: e.message }; }
      },
    };
  })();

  // ---------------------------------------------------------------- Helpers
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function toast(msg, bad) {
    const t = $("#toast");
    t.textContent = msg; t.className = "toast" + (bad ? " toast-bad" : ""); t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 3200);
  }
  function apply(data) {
    if (!data || data.ok === false) return false;
    state = { teams: data.teams || [], results: data.results || {}, settings: data.settings || state.settings };
    render();
    return true;
  }
  async function refresh() {
    try { apply(await apiGet()); }
    catch (e) { $("#bracket-note").textContent = "Couldn't load the latest data. Check your connection and tap Refresh."; }
  }
  async function adminCall(body, okMsg) {
    const res = await apiPost({ ...body, pin: adminPin });
    if (res.ok === false) { toast(res.error || "Something went wrong.", true); return false; }
    apply(res); if (okMsg) toast(okMsg); return true;
  }

  // ---------------------------------------------------------------- Modal
  function modal({ title, body, actions }) {
    $("#modal-title").textContent = title;
    const b = $("#modal-body");
    b.innerHTML = "";
    if (typeof body === "string") b.innerHTML = body; else if (body) b.appendChild(body);
    const a = $("#modal-actions");
    a.innerHTML = "";
    actions.forEach((act) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn " + (act.cls || "btn-ghost-dark");
      btn.textContent = act.label;
      btn.onclick = async () => { const r = act.onClick ? await act.onClick() : null; if (r !== "keep") closeModal(); };
      a.appendChild(btn);
    });
    $("#modal").hidden = false;
    const first = b.querySelector("input"); if (first) setTimeout(() => first.focus(), 50);
  }
  function closeModal() { $("#modal").hidden = true; }
  $("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

  // ---------------------------------------------------------------- Static text
  function fillStatic() {
    document.title = `${C.eventName} ${C.year}`;
    $("#hero-name").textContent = C.eventName;
    $("#hero-year").textContent = C.year;
    $("#hero-dates").textContent = C.dates;
    $("#hero-tagline").textContent = C.tagline;
    $("#d-dates").textContent = C.dates;
    $("#d-venue").textContent = C.venue;
    $("#d-deadline").textContent = deadlineText();
    $("#d-max").textContent = C.maxTeams;
    $("#d-about").textContent = C.about;
    $("#footer-name").textContent = `${C.eventName} ${C.year}`;
    if (C.contact) { const c = $("#d-contact"); c.hidden = false; c.innerHTML = `Questions? Contact <strong>${esc(C.contact)}</strong>`; }
    $("#demo-banner").hidden = !DEMO;
  }

  // ---------------------------------------------------------------- Sign-up deadline
  function deadline() {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(C.signupBy || "").trim());
    return m ? new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59) : null;
  }
  function deadlineText() {
    const d = deadline();
    return d ? d.toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric" }) : "TBA";
  }

  // ---------------------------------------------------------------- Render
  function render() {
    const { teams, settings } = state;
    const max = settings.maxTeams || C.maxTeams;
    const left = Math.max(0, max - teams.length);
    const open = settings.registrationOpen && !settings.drawMade && left > 0;

    $("#hero-spots").textContent = settings.drawMade ? "The draw is set — follow along in the bracket."
      : open ? `${left} of ${max} spots left` + (deadline() ? ` · sign up by ${deadlineText()}` : "")
      : left === 0 ? "The bonspiel is full" : "Registration is closed";
    $("#team-count").textContent = `${teams.length} / ${max}`;

    // registration form
    const form = $("#reg-form"), status = $("#reg-status");
    form.hidden = !open;
    status.hidden = open;
    if (!open) status.textContent = settings.drawMade ? "Registration is closed — the draw has been made." :
      left === 0 ? "All spots are taken. Contact the organizer to get on the waitlist." : "Registration is currently closed.";

    renderTeams();
    renderBracket();
    renderAdmin();
  }

  function renderTeams() {
    const list = $("#team-list");
    const teams = [...state.teams];
    if (state.settings.drawMade) teams.sort((a, b) => (a.seed || 99) - (b.seed || 99));
    if (!teams.length) { list.innerHTML = `<p class="empty">No teams yet — be the first to sign up!</p>`; return; }
    const isAdmin = !!adminPin && !state.settings.drawMade;
    list.innerHTML = teams.map((t) => `
      <article class="team-card">
        <div class="team-top">
          <h3>${esc(t.team)}</h3>
          ${t.seed ? `<span class="seed">Seed ${t.seed}</span>` : ""}
        </div>
        <dl class="lineup">
          <div><dt>Skip</dt><dd>${esc(t.skip)}</dd></div>
          <div><dt>Third</dt><dd>${esc(t.third)}</dd></div>
          <div><dt>Second</dt><dd>${esc(t.second)}</dd></div>
          <div><dt>Lead</dt><dd>${esc(t.lead)}</dd></div>
        </dl>
        ${isAdmin ? `<button class="link-btn danger" data-remove="${esc(t.id)}" type="button">Remove team</button>` : ""}
      </article>`).join("");
    list.querySelectorAll("[data-remove]").forEach((b) => b.onclick = () => {
      const t = state.teams.find((x) => x.id === b.dataset.remove);
      modal({ title: "Remove team?", body: `<p>Remove <strong>${esc(t.team)}</strong> from the bonspiel?</p>`,
        actions: [{ label: "Cancel" }, { label: "Remove", cls: "btn-danger", onClick: () => adminCall({ action: "removeTeam", id: t.id }, "Team removed") }] });
    });
  }

  function renderBracket() {
    const root = $("#bracket-root");
    const { teams, results, settings } = state;
    const size = Bracket.bracketSize(Math.max(settings.drawMade ? teams.length : (settings.maxTeams || C.maxTeams), 2));
    const s = Bracket.build(size, C.finalResetGame);
    const res = Bracket.resolve(s, teams, results, settings.drawMade);
    // After the draw, hide bye games so a smaller field gets a smaller bracket
    const pr = settings.drawMade ? Bracket.prune(s, teams.length) : null;
    const show = (g) => !pr || !pr.skip(g.id);
    const numOf = (id) => (pr ? pr.num[id] : s.byId[id].num);

    $("#bracket-note").textContent = settings.drawMade
      ? "A loss drops a team to the B side. A second loss and they're out."
      : "The bracket fills in once registration closes and the organizer makes the draw.";

    const ch = $("#champion");
    if (res.champion && !res.champion.bye) {
      ch.hidden = false;
      ch.innerHTML = `<span class="trophy" aria-hidden="true">🏆</span><div><span class="detail-label">${esc(C.eventName)} ${esc(C.year)} champions</span><strong>${esc(res.champion.team)}</strong></div>`;
    } else ch.hidden = true;

    const label = (src) => {
      if (pr) src = pr.eff(src);
      if (src.seed) return `Seed ${src.seed}`;
      return `${src.winner ? "Winner" : "Loser"} of Game ${numOf(src.winner || src.loser)}`;
    };

    const gameHtml = (g) => {
      const r = res.games[g.id];
      if (r.state === "notneeded") return `<div class="game game-off"><div class="game-head">Game ${numOf(g.id)} · if needed</div><div class="game-skip">Not needed</div></div>`;
      const sideHtml = (team, src) => {
        if (!team) return `<div class="slot slot-tbd">${esc(g.id === "GF2" ? "TBD" : label(src))}</div>`;
        if (team.bye) return `<div class="slot slot-bye">Bye</div>`;
        const won = r.winner && r.winner === team, lost = r.state === "done" && r.loser === team;
        const clickable = adminPin && (r.state === "ready" || r.state === "done");
        return `<${clickable ? "button type=\"button\"" : "div"} class="slot${won ? " slot-win" : ""}${lost ? " slot-lose" : ""}${clickable ? " slot-click" : ""}" data-game="${g.id}" data-team="${esc(team.id)}">
          ${team.seed && g.id.startsWith("W") && (g.id.startsWith("W1") || (pr && [g.a, g.b].some((x) => pr.eff(x).seed === team.seed))) ? `<span class="slot-seed">${team.seed}</span>` : ""}<span class="slot-name">${esc(team.team)}</span>${won ? `<span class="slot-check" aria-label="winner">✓</span>` : ""}
        </${clickable ? "button" : "div"}>`;
      };
      const head = `Game ${numOf(g.id)}${g.ifNecessary ? " · if needed" : ""}${r.score ? ` · <span class="score">${esc(r.score)}</span>` : ""}`;
      return `<div class="game game-${r.state}"><div class="game-head">${head}</div>${sideHtml(r.a, g.a)}${sideHtml(r.b, g.b)}</div>`;
    };

    const roundName = (side, i, total) => {
      if (side === "A") return i === total - 1 ? "A final" : i === total - 2 ? "A semis" : `A round ${i + 1}`;
      return i === total - 1 ? "B final" : `B round ${i + 1}`;
    };
    const col = (games, name) => `<div class="round"><div class="round-name">${name}</div><div class="round-games">${games.map(gameHtml).join("")}</div></div>`;
    const W = s.W.map((r) => r.filter(show)).filter((r) => r.length);
    const L = s.L.map((r) => r.filter(show)).filter((r) => r.length);

    root.innerHTML = `
      <div class="bracket-block">
        <h3 class="bracket-title">A side <span>— undefeated</span></h3>
        <div class="bracket-scroll"><div class="rounds">${W.map((r, i) => col(r, roundName("A", i, W.length))).join("")}</div></div>
      </div>
      <div class="bracket-block">
        <h3 class="bracket-title">B side <span>— one loss</span></h3>
        <div class="bracket-scroll"><div class="rounds rounds-b">${L.map((r, i) => col(r, roundName("B", i, L.length))).join("")}</div></div>
      </div>
      <div class="bracket-block">
        <h3 class="bracket-title">Championship</h3>
        <div class="bracket-scroll"><div class="rounds">${col(s.GF, "Final")}</div></div>
      </div>`;

    root.querySelectorAll(".slot-click").forEach((el) => el.onclick = () => openResult(el.dataset.game, el.dataset.team, s, res));
  }

  function openResult(gameId, teamId, s, res) {
    const r = res.games[gameId];
    const team = [r.a, r.b].find((t) => t && t.id === teamId);
    const other = r.a === team ? r.b : r.a;
    const wrap = document.createElement("div");
    wrap.innerHTML = `<p><strong>${esc(team.team)}</strong> beat <strong>${esc(other.team)}</strong></p>
      <label class="field"><span>Final score (optional)</span><input id="score-in" maxlength="20" placeholder="e.g. 7–4" value="${esc(r.state === "done" && r.winner === team ? r.score || "" : "")}"></label>
      ${r.state === "done" ? `<p class="small">Changing a result also clears any later games that depended on it.</p>` : ""}`;
    const actions = [{ label: "Cancel" }];
    if (r.state === "done") actions.push({ label: "Clear result", cls: "btn-danger", onClick: () => adminCall({ action: "clearResult", matchId: gameId }, "Result cleared") });
    actions.push({ label: "Save winner", cls: "btn-primary", onClick: () => adminCall({ action: "result", matchId: gameId, winner: teamId, score: $("#score-in").value.trim() }, "Result saved") });
    const pr = state.settings.drawMade ? Bracket.prune(s, state.teams.length) : null;
    modal({ title: `Game ${pr ? pr.num[gameId] : s.byId[gameId].num}`, body: wrap, actions });
  }

  function renderAdmin() {
    const on = !!adminPin;
    $("#admin").hidden = !on;
    $("#admin-open").hidden = on;
    document.body.classList.toggle("is-admin", on);
    if (!on) return;
    const s = state.settings;
    const tg = $("#admin-toggle-reg");
    tg.textContent = s.registrationOpen ? "Close registration" : "Reopen registration";
    tg.disabled = s.drawMade;
    $("#admin-draw").textContent = s.drawMade ? "Undo the draw" : "Make the draw";
    $("#admin-draw").className = "btn " + (s.drawMade ? "btn-danger" : "btn-primary");
    $("#admin-demo-fill").hidden = !DEMO || s.drawMade;
  }

  // ---------------------------------------------------------------- Events
  $("#reg-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, msg = $("#reg-msg"), btn = $("#reg-submit");
    const body = Object.fromEntries(new FormData(f).entries());
    const missing = ["team", "skip", "third", "second", "lead"].filter((k) => !String(body[k] || "").trim());
    if (missing.length) {
      msg.textContent = "Please fill in the team name and all four players."; msg.className = "form-msg bad";
      f.querySelector(`[name=${missing[0]}]`).focus(); return;
    }
    btn.disabled = true; msg.textContent = "Registering…"; msg.className = "form-msg";
    try {
      const res = await apiPost({ action: "register", ...body });
      if (res.ok === false) { msg.textContent = res.error; msg.className = "form-msg bad"; }
      else {
        msg.textContent = ""; f.reset();
        await refresh();
        modal({ title: "You're in! 🥌", body: `<p><strong>${esc(body.team)}</strong> is registered for the ${esc(C.eventName)}. Watch this page for the draw.</p>`, actions: [{ label: "Done", cls: "btn-primary" }] });
      }
    } catch (err) { msg.textContent = "Couldn't reach the sign-up sheet. Please try again."; msg.className = "form-msg bad"; }
    btn.disabled = false;
  });

  $("#refresh-btn").onclick = () => refresh().then(() => toast("Bracket updated"));

  $("#admin-open").onclick = () => {
    modal({
      title: "Organizer sign-in",
      body: `<label class="field"><span>Organizer PIN</span><input id="pin-in" type="password" inputmode="numeric" autocomplete="off"></label>${DEMO ? `<p class="small">Demo PIN: 1234</p>` : ""}`,
      actions: [{ label: "Cancel" }, { label: "Sign in", cls: "btn-primary", onClick: async () => {
        const pin = $("#pin-in").value.trim();
        const res = await apiPost({ action: "checkPin", pin });
        if (res.ok === false) { toast(res.error || "Wrong PIN.", true); return "keep"; }
        adminPin = pin; try { sessionStorage.setItem("rb-pin", pin); } catch (e) {}
        render(); toast("Signed in as organizer");
        setTimeout(() => $("#admin").scrollIntoView({ behavior: "smooth" }), 100);
      } }],
    });
  };
  $("#admin-logout").onclick = () => { adminPin = null; try { sessionStorage.removeItem("rb-pin"); } catch (e) {} render(); };
  $("#admin-toggle-reg").onclick = () => adminCall({ action: "setRegistration", open: !state.settings.registrationOpen },
    state.settings.registrationOpen ? "Registration closed" : "Registration reopened");
  $("#admin-demo-fill").onclick = () => adminCall({ action: "demoFill" }, "Sample teams added");
  $("#admin-draw").onclick = () => {
    if (state.settings.drawMade) {
      modal({ title: "Undo the draw?", body: "<p>This clears all seeds <strong>and every recorded result</strong>.</p>",
        actions: [{ label: "Cancel" }, { label: "Undo draw", cls: "btn-danger", onClick: () => adminCall({ action: "undoDraw" }, "Draw undone") }] });
      return;
    }
    if (state.teams.length < 2) { toast("You need at least 2 teams for a draw.", true); return; }
    modal({ title: "Make the draw?", body: `<p>This randomly seeds all <strong>${state.teams.length}</strong> teams into the bracket and closes registration.</p>`,
      actions: [{ label: "Cancel" }, { label: "Make the draw", cls: "btn-primary", onClick: () => adminCall({ action: "draw" }, "The draw is set!") }] });
  };

  // ---------------------------------------------------------------- Start
  fillStatic();
  render();
  refresh();
  setInterval(() => { if (document.visibilityState === "visible" && $("#modal").hidden) refresh(); }, 60000);
})();
