/* Minidemo de ONE MORE STAR: mirar por la ventana, mejorar los instrumentos y descubrir.
   Habitación, niño y astros son los dibujos del juego. */
NTAVDemo.define('one-more-star', {
  name: 'ONE MORE STAR',
  goal: 'Es 2008, tienes nueve años y una ventana.',
  intro: 'Toca el cielo para reunir curiosidad, consigue mejores instrumentos y haz tu primer descubrimiento.',
  outro: 'El juego completo sigue durante diez capítulos: una vida entera mirando el cielo.',
  keys: 'Ratón: haz clic en el cielo. Teclado: espacio para mirar y flechas para enfocar.',
  touch: 'Toca el cielo. Cuando toque enfocar, arrastra el dedo a los lados.',
  images: ['oms.webp'], pixel: true, font: '"Pixelify Sans"',
  wide: [270, 160], tall: [135, 170],
  keymap: { Space: 'look', Enter: 'look', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' },
  buttons: () => [{ id: 'bino', label: 'Binoculares · 15' }, { id: 'note', label: 'Cuaderno · 45' }, { id: 'scope', label: 'Telescopio · 120' }],

  start(api) {
    const { clamp, rand } = api;
    const OX = Math.round((api.W - 135) / 2), OY = -14, WIN = { x: OX + 33, y: 33 + OY, w: 71, h: 76 };
    const FONT = { weight: 600, stroke: '#070a1c', line: 2.5 };
    const COST = { bino: 15, note: 45, scope: 120 }, NAME = { bino: 'Binoculares', note: 'Cuaderno', scope: 'Telescopio' };
    const own = { bino: false, note: false, scope: false };
    const stars = Array.from({ length: 90 }, (_, i) => ({ x: rand(WIN.w), y: rand(WIN.h * .78), s: rand() < .12 ? 2 : 1, p: rand(6), dim: i > 38 }));
    let cur = 0, total = 0, taps = 0, meteor = null, nextMeteor = 7, card = null, focus = null, drag = null, pulse = [], done = 0;
    // Cada hallazgo se enseña en una ficha, como en el diario del juego
    const FIND = {
      moon: ['La Luna', 'Con binoculares se ven sus cráteres.', 0, 0],
      pleiades: ['Las Pléyades', 'Un cúmulo de estrellas jóvenes.', 0, 1],
      jupiter: ['Júpiter', 'Cuatro puntos lo acompañan: sus lunas.', 1, 0],
    };
    const found = [];

    function gain(n, x, y) { cur += n; total += n; api.float('+' + n, x, y, '#f6c36a', 9, .9); }
    function look(x, y) {
      if (card || focus) return;
      taps++; pulse.push({ x, y, t: 0 });
      gain(own.bino ? 4 : 1, x, y); api.sfx('tap');
    }
    function discover(id) { found.push(id); card = { id, t: 0 }; api.sfx('great'); }
    function buy(id) {
      if (own[id] || cur < COST[id] || card || focus) return;
      cur -= COST[id]; own[id] = true; api.sfx('good');
      if (id === 'bino') discover('moon');
      if (id === 'note') discover('pleiades');
      if (id === 'scope') { focus = { v: .06, goal: rand(.58, .82), hold: 0 }; }
    }
    function buttons() {
      const wanted = Object.keys(COST).find(k => !own[k]);
      for (const k in COST) api.button(k, { label: own[k] ? NAME[k] + ' ✓' : `${NAME[k]} · ${COST[k]}`, off: own[k] || k !== wanted || cur < COST[k] || !!card || !!focus, glow: k === wanted && cur >= COST[k] && !card });
    }
    buttons();

    return {
      press(id) { if (id === 'look') { if (card) closeCard(); else look(WIN.x + rand(10, WIN.w - 10), WIN.y + rand(8, 50)); } else buy(id); },
      down(q) {
        if (card) { closeCard(); return; }
        if (focus) { drag = { x: q.x, v: focus.v }; return; }
        if (meteor && Math.hypot(q.x - meteor.x, q.y - meteor.y) < 16) { gain(15, meteor.x, meteor.y); api.float('¡Meteoro!', meteor.x, meteor.y - 9, '#fff', 9, 1.2); api.sfx('coin'); meteor = null; return; }
        if (q.x > WIN.x && q.x < WIN.x + WIN.w && q.y > WIN.y && q.y < WIN.y + WIN.h) look(q.x, q.y);
      },
      move(q, pressed) { if (pressed && focus && drag) focus.v = clamp(drag.v + (q.x - drag.x) / 95); },
      up() { drag = null; },
      update(dt) {
        pulse.forEach(p => { p.t += dt; }); pulse = pulse.filter(p => p.t < .5);
        if (own.note && !focus && !card) { const n = 4 * dt; cur += n; total += n; }
        if (card) card.t += dt;
        if (!card && !focus) {
          if ((nextMeteor -= dt) < 0 && !meteor) { meteor = { x: WIN.x + WIN.w, y: WIN.y + rand(6, 22) }; nextMeteor = rand(7, 10); }
          if (meteor) { meteor.x -= 26 * dt; meteor.y += 10 * dt; if (meteor.x < WIN.x) meteor = null; }
        }
        if (focus) {
          focus.v = clamp(focus.v + ((api.held.right ? 1 : 0) - (api.held.left ? 1 : 0)) * dt * .28);
          focus.hold = Math.abs(focus.v - focus.goal) < .035 ? focus.hold + dt : 0;
          if (focus.hold > .9) { focus = null; discover('jupiter'); }
        }
        if (done && (done += dt) > .4) api.end(true, 'Una estrella más', 'Así empieza todo: miras, aprendes y ves un poco más lejos. Con esas cuatro lunas, Galileo cambió la forma de entender el cielo.');
        buttons();
        api.hint(card ? 'Has descubierto algo. Toca para guardarlo en tu diario.'
          : focus ? 'Está borroso. Muévete a los lados despacio hasta verlo nítido.'
          : meteor ? '¡Un meteoro! Tócalo antes de que se vaya.'
          : !own.bino ? (cur < COST.bino ? `Toca el cielo para reunir curiosidad: ${Math.floor(cur)} de ${COST.bino}.` : 'Ya puedes conseguir los binoculares.')
          : !own.note ? (cur < COST.note ? 'Con binoculares, cada mirada vale cuatro. Sigue mirando.' : 'Un cuaderno apunta por ti aunque no toques nada.')
          : !own.scope ? (cur < COST.scope ? 'El cuaderno ya suma solo. Ahorra para el telescopio.' : 'Ya tienes para el telescopio.') : '');
      },
      draw(g) {
        // Cielo tras la ventana
        const band = ['#080b20', '#0a0e28', '#0d1230', '#11173b', '#171d47', '#1d2350'];
        band.forEach((c, i) => { g.fillStyle = c; g.fillRect(WIN.x, WIN.y + i * WIN.h / 6, WIN.w, WIN.h / 6 + 1); });
        for (const s of stars) {
          if (s.dim && !own.bino) continue;
          g.globalAlpha = .45 + .45 * Math.sin(api.time * 1.6 + s.p); g.fillStyle = '#e9eeff'; g.fillRect((WIN.x + s.x) | 0, (WIN.y + s.y) | 0, s.s, s.s);
        }
        g.globalAlpha = 1;
        g.drawImage(api.img.oms, 135, 0, 64, 64, WIN.x + 46, WIN.y + 8, 15, 15);
        if (own.note) g.drawImage(api.img.oms, 135, 64, 64, 64, WIN.x + 2, WIN.y + 20, 28, 28);
        if (own.scope) g.drawImage(api.img.oms, 199, 0, 64, 64, WIN.x + 44, WIN.y + 44, 9, 9);
        g.fillStyle = '#060818'; for (let x = 0; x < WIN.w; x++) { const h = 10 + 4 * Math.sin(x / 7) + 3 * Math.sin(x / 3.1 + 2); g.fillRect(WIN.x + x, (WIN.y + WIN.h - h) | 0, 1, h + 1); }
        if (meteor) for (let i = 0; i < 14; i++) { g.globalAlpha = 1 - i / 14; g.fillStyle = i ? '#cfe0ff' : '#fff'; const s = i ? 1 : 2; g.fillRect((meteor.x + i) | 0, (meteor.y - i * .4) | 0, s, s); }
        g.globalAlpha = 1;
        for (const p of pulse) { g.globalAlpha = 1 - p.t * 2; g.fillStyle = '#f6c36a'; const r = 2 + p.t * 12; for (let i = 0; i < 8; i++) g.fillRect((p.x + Math.cos(i * .785) * r) | 0, (p.y + Math.sin(i * .785) * r) | 0, 1, 1); }
        g.globalAlpha = 1;
        // Pared de los lados: continúa el papel de la habitación
        if (OX) {
          for (const x of [0, OX + 135]) {
            g.drawImage(api.img.oms, 0, 42, 8, 118, x, 0, 1, 1);
            g.fillStyle = '#1b2045'; g.fillRect(x, 0, OX + 1, api.H); g.fillStyle = '#1f2550'; for (let i = 2; i < OX; i += 8) g.fillRect(x + i, 0, 1, api.H);
            g.fillStyle = '#141939'; g.fillRect(x, 154, OX + 1, 4); g.fillStyle = '#4b342c'; g.fillRect(x, 158, OX + 1, 6);
          }
          // Los hallazgos se cuelgan en la pared
          [[14, 24], [14, 84], [OX + 135 + 16, 24]].forEach(([x, y], i) => {
            const f = found[i];
            g.fillStyle = f ? '#c8b48c' : '#2a3060'; g.fillRect(x, y, 38, 38); g.fillStyle = f ? '#070a1c' : '#1b2045'; g.fillRect(x + 2, y + 2, 34, 34);
            if (f) g.drawImage(api.img.oms, 135 + FIND[f][2] * 64, FIND[f][3] * 64, 64, 64, x + 3, y + 3, 32, 32); else api.text(g, '?', x + 19, y + 20, 16, '#3a427c', { ...FONT, line: 0 });
          });
        }
        g.drawImage(api.img.oms, 0, 0, 135, 240, OX, OY, 135, 240);
        // Quien mira
        const up = own.bino && (pulse.length > 0);
        g.drawImage(api.img.oms, up ? 159 : 135, 130, 20, up ? 68 : 60, OX + 58, OY + (up ? 108 : 116), 20, up ? 68 : 60);
        if (own.note) g.drawImage(api.img.oms, 135 + 72, 130, 14, 17, OX + 88, OY + 112, 14, 17);
        if (own.bino && !up) g.drawImage(api.img.oms, 135 + 48, 130, 18, 11, OX + 24, OY + 118, 18, 11);
        if (own.scope) { g.save(); g.translate(OX + 100, OY + 110); g.fillStyle = '#6b4a35'; g.fillRect(-1, 0, 2, 18); g.rotate(-.7); g.fillStyle = '#c9ccd8'; g.fillRect(-9, -3, 20, 5); g.fillStyle = '#8d93ab'; g.fillRect(-13, -2, 4, 3); g.fillStyle = '#f6c36a'; g.fillRect(9, -4, 3, 7); g.restore(); }
        g.fillStyle = 'rgba(7,10,28,.72)'; g.fillRect(api.W / 2 - 46, 3, 92, 13);
        api.text(g, `Curiosidad ${Math.floor(cur)}`, api.W / 2, 10, 11, '#f3e9d2', { ...FONT, line: 0 });
        api.drawFloats(g, FONT);

        if (focus || card) { g.fillStyle = 'rgba(4,6,18,.9)'; g.fillRect(0, 0, api.W, api.H); }
        const cx = api.W / 2;
        if (focus) {
          const cy = 70, blur = Math.abs(focus.v - focus.goal), n = Math.max(3, Math.round(64 / (1 + blur * 34))), s = 96;
          g.save(); g.beginPath(); g.arc(cx, cy, 52, 0, 7); g.fillStyle = '#0a0e24'; g.fill(); g.clip();
          const off = this.lens || (this.lens = document.createElement('canvas')); off.width = off.height = 64;
          const o = off.getContext('2d'); o.imageSmoothingEnabled = true; o.clearRect(0, 0, 64, 64); o.drawImage(api.img.oms, 199, 0, 64, 64, 0, 0, n, n);
          const d = blur * 42; g.globalAlpha = blur > .035 ? .5 : 1;
          for (const k of blur > .035 ? [-1, 1] : [0]) g.drawImage(off, 0, 0, n, n, cx - s * .3 + k * d, cy - s * .3, s * .6, s * .6);
          g.globalAlpha = clamp(1.1 - blur * 5, .08, 1); g.fillStyle = '#fff'; for (const k of [-46, -37, 36, 45]) g.fillRect((cx + k + blur * 30 * Math.sin(k)) | 0, cy + ((k * k) % 5) - 2, 2, 2);
          g.restore();
          g.strokeStyle = '#c9ccd8'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 53, 0, 7); g.stroke();
          g.fillStyle = '#2a3060'; g.fillRect(cx - 48, 138, 96, 4); g.fillStyle = '#f6c36a'; g.fillRect(cx - 50 + focus.v * 96, 133, 4, 14);
          if (focus.hold) { g.strokeStyle = '#f6c36a'; g.beginPath(); g.arc(cx, cy, 53, -1.57, -1.57 + focus.hold / .9 * 6.28); g.stroke(); }
        }
        if (card) {
          const [name, note, a, b] = FIND[card.id], s = Math.round(64 * Math.min(1, card.t * 4));
          g.drawImage(api.img.oms, 135 + a * 64, b * 64, 64, 64, cx - s / 2, 58 - s / 2, s, s);
          if (card.id === 'jupiter') { g.fillStyle = '#fff'; for (const k of [-46, -39, 38, 46]) g.fillRect(cx + k, 58 + ((k * k) % 5) - 2, 2, 2); }
          api.text(g, name, cx, 104, 15, '#f6c36a', { ...FONT, font: '"Pixelify Sans", monospace', line: 0 });
          // La nota va en dos líneas para que quepa en el celular
          const words = note.split(' '), half = Math.ceil(words.length / 2);
          api.text(g, words.slice(0, half).join(' '), cx, 122, 10, '#f3e9d2', { ...FONT, line: 0 }); api.text(g, words.slice(half).join(' '), cx, 134, 10, '#f3e9d2', { ...FONT, line: 0 });
        }
      },
      debug: () => ({ cur, own, card, focus, meteor, WIN, found, give: n => { cur += n; } }),
    };

    function closeCard() {
      if (card.t < .35) return;
      if (card.id === 'jupiter') done = .01;
      card = null; api.sfx('tap');
    }
  },
});
