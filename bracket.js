// Double-knockout bracket logic (no DOM). Works in the browser and in Node for testing.
(function (root) {
  const BYE = { bye: true, team: "BYE" };

  function bracketSize(teamCount) {
    let s = 4;
    while (s < teamCount) s *= 2;
    return s;
  }

  // Standard seeding order so top seeds meet late and get any byes.
  function seedOrder(n) {
    let order = [1, 2];
    while (order.length < n) {
      const m = order.length * 2 + 1;
      order = order.flatMap((s) => [s, m - s]);
    }
    return order;
  }

  // Build the structure: every game knows where its two teams come from.
  function build(size, withReset) {
    const k = Math.log2(size);
    const W = [], L = [];
    const order = seedOrder(size);

    // A side (winners)
    for (let r = 1; r <= k; r++) {
      const games = [];
      const count = size / Math.pow(2, r);
      for (let i = 0; i < count; i++) {
        const id = `W${r}-${i + 1}`;
        if (r === 1) {
          games.push({ id, a: { seed: order[2 * i] }, b: { seed: order[2 * i + 1] } });
        } else {
          games.push({ id, a: { winner: `W${r - 1}-${2 * i + 1}` }, b: { winner: `W${r - 1}-${2 * i + 2}` } });
        }
      }
      W.push(games);
    }

    // B side (losers)
    const L1 = [];
    for (let i = 0; i < size / 4; i++) {
      L1.push({ id: `L1-${i + 1}`, a: { loser: `W1-${2 * i + 1}` }, b: { loser: `W1-${2 * i + 2}` } });
    }
    L.push(L1);
    for (let r = 2; r <= k; r++) {
      // "drop" round: B-side survivors vs teams just knocked off the A side
      const dropRound = 2 * r - 2;
      const prev = L[L.length - 1];
      const count = size / Math.pow(2, r);
      const drop = [];
      for (let i = 0; i < count; i++) {
        const wIdx = r % 2 === 0 ? count - i : i + 1; // alternate order to avoid quick rematches
        drop.push({ id: `L${dropRound}-${i + 1}`, a: { winner: prev[i].id }, b: { loser: `W${r}-${wIdx}` } });
      }
      L.push(drop);
      if (r < k) {
        const cons = [];
        for (let i = 0; i < count / 2; i++) {
          cons.push({ id: `L${dropRound + 1}-${i + 1}`, a: { winner: drop[2 * i].id }, b: { winner: drop[2 * i + 1].id } });
        }
        L.push(cons);
      }
    }

    const aChamp = W[k - 1][0].id;
    const bChamp = L[L.length - 1][0].id;
    const GF = [{ id: "GF1", a: { winner: aChamp }, b: { winner: bChamp } }];
    if (withReset) GF.push({ id: "GF2", a: { winner: aChamp }, b: { winner: bChamp }, ifNecessary: true });

    // Game numbers in a sensible playing order
    const playOrder = [W[0], L[0]];
    for (let r = 2; r <= k; r++) {
      playOrder.push(W[r - 1]);
      playOrder.push(L[2 * r - 3]);
      if (r < k) playOrder.push(L[2 * r - 2]);
    }
    playOrder.push(GF);
    const byId = {};
    let n = 1;
    playOrder.flat().forEach((g) => { g.num = n++; byId[g.id] = g; });

    return { size, k, W, L, GF, byId, aChamp, bChamp };
  }

  // Work out who is in each game, given teams (with seeds) and recorded results.
  function resolve(structure, teams, results, drawMade) {
    const bySeed = {};
    teams.forEach((t) => { if (t.seed) bySeed[t.seed] = t; });
    const memo = {};

    function side(src) {
      if (src.seed) {
        if (!drawMade) return null;
        return bySeed[src.seed] || BYE;
      }
      const g = game(src.winner || src.loser);
      return src.winner ? g.winner : g.loser;
    }

    function game(id) {
      if (memo[id]) return memo[id];
      const g = structure.byId[id];
      let a, b;
      if (id === "GF2") {
        const gf1 = game("GF1");
        const bChamp = game(structure.bChamp).winner;
        // Only played if the B-side champion won the first final
        if (!gf1.winner || gf1.winner.bye || gf1.winner !== bChamp) {
          return (memo[id] = { g, a: null, b: null, winner: null, loser: null, state: gf1.winner ? "notneeded" : "pending" });
        }
        a = gf1.a; b = gf1.b;
      } else {
        a = side(g.a); b = side(g.b);
      }
      let out = { g, a, b, winner: null, loser: null, state: "pending" };
      if (a && b) {
        if (a.bye && b.bye) out = { ...out, winner: BYE, loser: BYE, state: "bye" };
        else if (a.bye) out = { ...out, winner: b, loser: BYE, state: "bye" };
        else if (b.bye) out = { ...out, winner: a, loser: BYE, state: "bye" };
        else {
          const r = results[id];
          if (r && (r.winner === a.id || r.winner === b.id)) {
            const aWon = r.winner === a.id;
            out = { ...out, winner: aWon ? a : b, loser: aWon ? b : a, score: r.score || "", state: "done" };
          } else {
            out.state = "ready";
          }
        }
      }
      return (memo[id] = out);
    }

    Object.keys(structure.byId).forEach(game);

    let champion = null;
    const gf1 = memo.GF1, gf2 = memo.GF2;
    if (gf1 && gf1.state === "done" || gf1 && gf1.state === "bye") {
      const aChampTeam = memo[structure.aChamp].winner;
      if (!gf2 || gf1.winner === aChampTeam) champion = gf1.winner;
      else if (gf2.state === "done") champion = gf2.winner;
    }
    return { games: memo, champion };
  }

  const api = { BYE, bracketSize, seedOrder, build, resolve };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Bracket = api;
})(typeof window !== "undefined" ? window : globalThis);
