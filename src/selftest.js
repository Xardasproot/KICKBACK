// Nur mit index.html?debug geladen: lässt Matches gegen Bots im Schnelldurchlauf laufen.
// Konsole: await FPS.selftest.match('real', 'frontline', { bots: 12, seconds: 120 })  oder  await FPS.selftest.all()
(() => {
  const errors = [];
  window.addEventListener('error', (e) => errors.push(`${e.message} @ ${(e.filename || '').split('/').pop()}:${e.lineno}`));
  const assert = console.assert;
  console.assert = (ok, ...text) => { if (!ok) errors.push(`assert: ${text.join(' ')}`); assert.call(console, ok, ...text); };

  const click = (id) => document.getElementById(id).click();

  /** Lobby öffnen, Modus und Map wählen, Match starten und ins Spiel gehen. */
  async function open(mode, map, { bots = 8, level = 'normal', weapon = 'ar15', rules = '' } = {}) {
    const d = FPS.debug;
    d.paused = true;
    d.input.reset();
    if (d.match.mode) d.match.stop();
    d.menu.setMatch(false);
    d.net.leave();
    await d.menu.choose('bots');
    d.menu.pickMap(map, false);
    d.bots.setup(bots, level);
    d.net.gameMode = mode;
    d.net.rules = rules;
    click('lobby-start');
    document.querySelector(`.card[data-weapon="${weapon}"]`).click();
    click('start');
    return d;
  }

  /** Match laufen lassen, bis es endet oder die Zeit um ist. Der Spieler steht nur herum. */
  async function match(mode, map, options = {}) {
    const { seconds = 90 } = options;
    errors.length = 0;
    const d = await open(mode, map, options);
    const t0 = performance.now();
    let t = 0;
    let slowest = 0;
    let shots = 0;
    const shoot = d.bots.shoot;
    d.bots.shoot = function (...a) { shots++; return shoot.apply(this, a); };
    try {
      for (; t < seconds && d.match.mode; t += 0.5) {
        const a = performance.now();
        d.step(30);
        slowest = Math.max(slowest, (performance.now() - a) / 30);
        if (performance.now() - t0 > 45000) break;
        if (t % 5 === 0) await new Promise((done) => setTimeout(done));
      }
    } catch (err) { errors.push(err.stack.split('\n').slice(0, 3).join(' | ')); }
    delete d.bots.shoot;
    const kills = d.bots.list.reduce((sum, b) => sum + b.kills, 0);
    const lost = d.bots.list.filter((b) => !Number.isFinite(b.player.position.x + b.player.position.y)).length;
    return { mode, map, seconds: Math.round(t), over: !d.match.mode, kills, shots, lost, msPerFrame: +((performance.now() - t0) / (t * 60)).toFixed(2), slowest: +slowest.toFixed(1), errors: [...errors] };
  }

  /** Jeder Modus einmal, dazu jede Map mindestens einmal. */
  async function all(seconds = 40) {
    const maps = Object.keys(FPS.MAPS).filter((id) => !FPS.MAPS[id].sim);
    const list = [];
    let i = 0;
    for (const mode of Object.keys(FPS.MODES)) list.push(await match(mode, FPS.MODES[mode].map || maps[i++ % maps.length], { seconds }));
    for (; i < maps.length; i++) list.push(await match('dm', maps[i], { seconds }));
    for (const id of Object.keys(FPS.MAPS)) if (FPS.MAPS[id].sim && !FPS.MAPS[id].only) list.push(await match('real', id, { seconds }));
    return list;
  }

  FPS.selftest = { open, match, all, errors };
})();
