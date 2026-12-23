// Waffenwahl am Todesbildschirm: Mausrad blättert durch die Waffen, Q/E durch die Arten. Gilt ab dem nächsten Einstieg.
(() => {
  /** Nächster Eintrag der Liste, am Ende geht es vorne weiter. Unbekanntes zählt als erster Eintrag. */
  const step = (list, now, by) => list[(Math.max(0, list.indexOf(now)) + by + list.length) % list.length];
  console.assert(step(['a', 'b', 'c'], 'c', 1) === 'a' && step(['a', 'b', 'c'], 'a', -1) === 'c' && step(['a'], 'x', 1) === 'a', 'rearm: step');

  class Rearm {
    /** ctx: { menu, match } */
    constructor(ctx) {
      this.ctx = ctx;
      this.box = document.getElementById('rearm');
      this.picture = this.box.querySelector('canvas');
      this.title = this.box.querySelector('b');
      this.text = this.box.querySelector('small');
      this.shown = '';
    }

    /** Läuft jeden Frame im Spiel; Tasten zählen nur, solange man tot ist. */
    update(input) {
      const { menu, match } = this.ctx;
      const on = match.dead > 0 && !!match.mode && !(match.ending > 0) && menu.armed && !match.unarmed;
      this.box.classList.toggle('hidden', !on);
      if (!on) return;
      const groups = menu.choices;
      const group = groups.find(([, ids]) => ids.includes(menu.selected)) || groups[0];
      if (input.pressed.has('Wheel')) menu.select(step(group[1], menu.selected, input.wheel));
      const turn = input.pressed.has('KeyE') - input.pressed.has('KeyQ');
      if (turn && groups.length > 1) menu.select(step(groups, group, turn)[1][0]);
      const id = menu.selected, sim = Object.hasOwn(FPS.milsim.GUNS, id) && match.sim;
      const { name } = FPS.gun(id), key = FPS.keys.name;
      const text = `${name}|${sim}`;
      if (text === this.shown) return;
      this.shown = text;
      this.title.textContent = `‹ ${name} ›`;
      this.text.textContent = `NEXT WEAPON · WHEEL${groups.length > 1 ? ` · ${key('KeyQ')} / ${key('KeyE')} TYPE` : ''} · TAB ALL GEAR`;
      this.picture.classList.toggle('hidden', !sim);
      if (sim) menu.pictures.order(id, this.picture);
    }
  }

  FPS.Rearm = Rearm;
})();
