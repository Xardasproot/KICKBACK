// Laufbahn: eigene Bilanz über alle Matches, bleibt im Browser. Level und Rang sind nur Anzeige, nichts wird freigeschaltet.
(() => {
  const KEY = 'kickback.career';
  const RANKS = ['ROOKIE', 'GUNNER', 'DAREDEVIL', 'WRECKER', 'MENACE', 'LEGEND'];   // alle fünf Level einer
  const FRESH = { matches: 0, wins: 0, kills: 0, deaths: 0, best: 0, far: 0 };

  const xpOf = (c) => c.kills * 10 + c.wins * 60 + c.matches * 15;
  const levelOf = (xp) => Math.floor(Math.sqrt(xp / 60)) + 1;
  const rankOf = (level) => RANKS[Math.min(RANKS.length - 1, Math.floor((level - 1) / 5))];
  console.assert(levelOf(0) === 1 && levelOf(60) === 2 && rankOf(5) === 'ROOKIE' && rankOf(6) === 'GUNNER' && rankOf(99) === 'LEGEND', 'career: levels and ranks');

  function load() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (err) { /* kein Speicher oder kaputter Eintrag */ }
    const c = { ...FRESH };
    for (const key of Object.keys(c)) if (saved && Number.isFinite(saved[key]) && saved[key] >= 0) c[key] = saved[key];
    return c;
  }

  /** Match eintragen. Liefert die Zeile fürs Siegerbanner. */
  function record({ kills, deaths, best, far }, won) {
    const c = load();
    const before = levelOf(xpOf(c));
    c.matches++;
    c.wins += won ? 1 : 0;
    c.kills += kills;
    c.deaths += deaths;
    c.best = Math.max(c.best, best);
    c.far = Math.max(c.far, far);
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (err) { /* kein Speicher verfügbar */ }
    const level = levelOf(xpOf(c));
    return `${level > before ? '▲ LEVEL UP: ' : 'YOU: LEVEL '}${level} · ${rankOf(level)}`;
  }

  /** Bilanz fürs Startmenü, leer vor dem ersten Match. */
  function summary() {
    const c = load();
    if (!c.matches) return '';
    const level = levelOf(xpOf(c));
    return `LEVEL ${level} · ${rankOf(level)}\n${c.kills} kills · ${(c.kills / Math.max(1, c.deaths)).toFixed(1)} K/D · ${c.wins} of ${c.matches} matches won\nBest streak ${c.best} · longest shot ${c.far} m`;
  }

  FPS.career = { record, summary };
})();
