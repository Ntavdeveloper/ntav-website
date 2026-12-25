/* Minidemo de VERDANT: suelta plantas en el frasco y une dos iguales para que crezcan.
   Las plantas son las de la familia clásica del juego. */
NTAVDemo.define('verdant', {
  name: 'VERDANT',
  goal: 'Haz crecer una flor sin que el frasco se desborde.',
  intro: 'Suelta plantas en el frasco. Dos iguales que se tocan se convierten en la siguiente.',
  outro: 'En el juego completo hay 100 niveles, diez salas con su propia regla, plagas y un jardín.',
  keys: 'Ratón: mueve y haz clic para soltar. Teclado: flechas y espacio.',
  touch: 'Arrastra el dedo para apuntar y suéltalo para dejar caer la planta.',
  images: ['vd.webp'], pixel: true,
  wide: [480, 330], tall: [270, 380],
  keymap: { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'drop', ArrowDown: 'drop', Enter: 'drop' },
  buttons: () => [{ id: 'prune', label: 'Podar (1)' }, { id: 'shake', label: 'Agitar (1)' }],

  start(api) {
    const { clamp, rand } = api;
    const NAMES = ['Espora', 'Semilla', 'Brote', 'Trébol', 'Hongo', 'Helecho', 'Flor'];
    const RAD = [10.5, 14, 18.5, 24, 30, 37.5, 46], GOAL = 6, GRAV = 620;
    const JW = 150, JX = (api.W - JW) / 2, JY = api.tall ? 74 : 62, BOTTOM = api.H - (api.tall ? 44 : 22), LINE = JY + 24;
    const FONT = { weight: 700, stroke: '#2b1a1e' };
    let plants = [], sparks = [], aim = api.W / 2, ready = .3, next = 0, now = 0, danger = 0, score = 0, streak = 0, sinceMerge = 9, tools = { prune: 1, shake: 1 }, pruning = false, best = 0, won = 0, drops = 0, quake = 0;
    const draws = [0, 0, 1, 0, 1, 2, 0, 1];
    const roll = () => (drops < draws.length ? draws[drops] : api.pick([0, 0, 1, 1, 2, 2, 3]));
    const sprite = (g, k, x, y, r, a = 0) => { const s = r * 2.72; g.save(); g.translate(x, y); g.rotate(a); g.drawImage(api.img.vd, k * 28, 0, 28, 28, -s / 2, -s / 2, s, s); g.restore(); };

    function drop() {
      if (ready > 0 || won) return;
      const r = RAD[now];
      plants.push({ k: now, x: clamp(aim, JX + r, JX + JW - r), y: JY - 14, px: 0, py: 0, vx: 0, vy: 40, a: 0, over: 0, born: 0, pop: 0 });
      drops++; now = next; next = roll(); ready = .55;
            api.sfx('tap');
    }
    function merge(a, b) {
      const k = a.k + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
      plants = plants.filter(p => p !== a && p !== b);
      plants.push({ k, x: clamp(x, JX + RAD[k], JX + JW - RAD[k]), y, vx: 0, vy: -50, a: 0, over: 0, born: 1, pop: .3 });
      streak++; sinceMerge = 0; score += (k + 1) * 10 * streak;
      for (let i = 0; i < 14; i++) sparks.push({ x, y, a: rand(6.28), v: rand(30, 90), t: 0, c: api.pick(['#fcd962', '#a8e060', '#ffb0c4']) });
      api.float(streak > 1 ? `${NAMES[k]} ×${streak}` : NAMES[k], x, y - RAD[k], '#fcd962', 14, 1.1);
      api.sfx(streak > 1 ? 'great' : 'good');
      best = Math.max(best, k);
      if (k === GOAL) won = .01;
    }
    function physics(dt) {
      const n = 6, h = dt / n;
      for (let s = 0; s < n; s++) {
        for (const p of plants) { p.vy += GRAV * h; p.vx *= .998; p.px = p.x; p.py = p.y; p.x += p.vx * h; p.y += p.vy * h; }
        for (let it = 0; it < 3; it++) {
          for (let i = 0; i < plants.length; i++) for (let j = i + 1; j < plants.length; j++) {
            const a = plants[i], b = plants[j], dx = b.x - a.x, dy = b.y - a.y, R = RAD[a.k] + RAD[b.k], d = Math.hypot(dx, dy) || .01;
            if (d >= R) continue;
            if (a.k === b.k && a.k < GOAL) { merge(a, b); return; }
            const ma = RAD[a.k] ** 2, mb = RAD[b.k] ** 2, k = (R - d) / d / (ma + mb) * .9;
            a.x -= dx * k * mb; a.y -= dy * k * mb; b.x += dx * k * ma; b.y += dy * k * ma;
          }
          for (const p of plants) { const r = RAD[p.k]; p.x = clamp(p.x, JX + r, JX + JW - r); p.y = Math.min(p.y, BOTTOM - r); }
        }
        for (const p of plants) {
          p.vx = clamp((p.x - p.px) / h, -260, 260) * .985; p.vy = clamp((p.y - p.py) / h, -260, 420);
          if (Math.abs(p.vx) < 2) p.vx = 0;
          p.a += p.vx * h / RAD[p.k];
        }
      }
    }
    const under = q => plants.find(p => Math.hypot(p.x - q.x, p.y - q.y) < RAD[p.k] + 3);
    function setPrune(on) {
      pruning = on;
      api.button('prune', { on, label: tools.prune ? 'Podar (1)' : 'Podar (0)', off: !tools.prune });
    }
    now = roll(); drops = 1; next = roll();
    setPrune(false);
    api.button('shake', { label: 'Agitar (1)', off: false });

    /* Fondo del invernadero, dibujado una vez */
    const bg = document.createElement('canvas'); bg.width = api.W; bg.height = api.H;
    (function () {
      const g = bg.getContext('2d'), box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, Math.ceil(w), Math.ceil(h)); }, W = api.W, H = api.H;
      ['#8fd0ee', '#a5daef', '#bfe5ee', '#d8efe6', '#eef6d8', '#fff4cc'].forEach((c, i) => { box(c, 0, i * H * .13, W, H * .14); for (let x = 0; x < W; x += 4) box(c, x + (i % 2) * 2, i * H * .13 - 2, 2, 2); });
      for (let x = 0; x < W; x++) { box('#9bd58a', x, H * .68 - 16 * Math.sin(x / 47), 1, H); box('#6cba6a', x, H * .78 - 10 * Math.sin(x / 29 + 2), 1, H); box('#4a9a58', x, H * .9 - 5 * Math.sin(x / 17), 1, H); }
      for (let x = 12; x < W; x += 72) { box('#8a5638', x, 0, 5, H); box('#be8759', x, 0, 1, H); }
      for (const y of [H * .3, H * .62]) { box('#8a5638', 0, y, W, 5); box('#be8759', 0, y, W, 1); }
      // Frasco
      box('rgba(233,250,244,.62)', JX, JY, JW, BOTTOM - JY);
      box('#7b4a2a', JX, BOTTOM - 3, JW, 10); box('#5fb84e', JX, BOTTOM - 4, JW, 3);
      for (const x of [JX - 7, JX + JW]) { box('#1d3a3a', x, JY - 6, 7, BOTTOM - JY + 14); box('#8fe0c4', x + 1, JY - 5, 5, BOTTOM - JY + 12); box('#d9fff0', x + 2, JY, 1, BOTTOM - JY); box('#43292a', x - 4, JY - 14, 15, 10); box('#be8759', x - 3, JY - 13, 13, 7); }
      box('#1d3a3a', JX - 7, BOTTOM + 6, JW + 14, 4);
    })();
    const panel = (g, x, y, w, h) => { g.fillStyle = '#2b1a1e'; g.fillRect(x, y, w, h); g.fillStyle = '#be8759'; g.fillRect(x + 1, y + 1, w - 2, h - 2); g.fillStyle = '#43292a'; g.fillRect(x + 3, y + 3, w - 6, h - 6); };

    return {
      press(id) {
        if (id === 'drop') drop();
        if (id === 'prune' && tools.prune) setPrune(!pruning);
        if (id === 'shake' && tools.shake) {
          tools.shake = 0; quake = .6; api.button('shake', { label: 'Agitar (0)', off: true }); api.sfx('smash');
          plants.forEach(p => { p.vx = rand(-240, 240); p.vy = rand(-260, -120); });
        }
      },
      down(q) { if (!pruning) aim = q.x; },
      move(q, pressed) { if (pressed || !q.touch) aim = q.x; },
      up(q) {
        if (pruning) {
          const p = under(q);
          if (p) { plants = plants.filter(o => o !== p); tools.prune = 0; setPrune(false); api.float('¡Zas!', p.x, p.y, '#fff', 14); api.sfx('hit'); }
          return;
        }
        aim = q.x; drop();
      },
      update(dt) {
        if (won) { won += dt; if (won > 1.6) api.end(true, '¡Ha florecido!', `${score} puntos. En el juego, la flor es solo la séptima de diez plantas: aún faltan el cactus, la carnívora y el bonsái.`); }
        const mx = (api.held.right ? 1 : 0) - (api.held.left ? 1 : 0);
        aim = clamp(aim + mx * 170 * dt, JX + RAD[now], JX + JW - RAD[now]);
        ready -= dt; sinceMerge += dt; if (sinceMerge > 1.6) streak = 0; quake = Math.max(0, quake - dt);
        physics(dt);
        let over = false;
        for (const p of plants) { p.born += dt; p.pop = Math.max(0, p.pop - dt); if (p.born > 1.2 && p.y - RAD[p.k] < LINE) over = true; }
        danger = over ? danger + dt : 0;
        sparks.forEach(s => { s.t += dt; s.x += Math.cos(s.a) * s.v * dt; s.y += Math.sin(s.a) * s.v * dt + 40 * s.t * dt; });
        sparks = sparks.filter(s => s.t < .6);
        if (danger > 2 && !won) api.end(false, 'El frasco se desbordó', `${score} puntos. Tu planta más grande fue: ${NAMES[best]}.`);
        api.hint(pruning ? 'Toca la planta que quieras quitar.'
          : danger > 0 ? '¡Cuidado! Si una planta pasa dos segundos sobre la línea roja, se acaba.'
          : drops < 4 ? 'Elige dónde cae. Junta dos esporas para hacer una semilla.'
          : best < 3 ? 'Dos iguales que se tocan crecen. Encadena uniones seguidas para sumar más.'
          : best < 5 ? 'Vas bien. Deja las grandes a un lado y une las pequeñas encima.' : 'Dos helechos hacen la flor. ¡Te falta muy poco!');
      },
      draw(g) {
        g.drawImage(bg, 0, 0);
        g.save();
        if (quake) g.translate(Math.sin(api.time * 70) * quake * 6, 0);
        const blink = danger > 0 && api.time % .3 < .15;
        g.fillStyle = blink ? '#fff' : '#d8485a';
        for (let x = JX + 3; x < JX + JW - 4; x += 10) g.fillRect(x, LINE, 6, 2);
        if (!won) {
          g.fillStyle = 'rgba(43,26,30,.28)'; for (let y = JY; y < BOTTOM - 6; y += 9) g.fillRect(Math.round(aim), y, 1, 4);
          if (ready < .25) sprite(g, now, aim, JY - 14, RAD[now]);
        }
        for (const p of plants) sprite(g, p.k, p.x, p.y, RAD[p.k] * (1 + Math.sin(p.pop / .3 * Math.PI) * .22), clamp(p.a, -.5, .5));
        for (const s of sparks) { g.fillStyle = s.c; g.fillRect(s.x, s.y, 3, 3); }
        api.drawFloats(g, FONT);
        g.restore();
        if (api.tall) {
          panel(g, 6, 6, 172, 30); api.text(g, `${score} puntos`, 92, 21, 14, '#fcd962', { ...FONT, line: 0 });
          panel(g, 184, 6, 80, 30); api.text(g, 'Sigue', 208, 21, 12, '#fff4dc', { ...FONT, line: 0 }); sprite(g, next, 244, 21, 9);
          g.fillStyle = 'rgba(43,26,30,.8)'; g.fillRect(0, api.H - 32, api.W, 32);
          for (let i = 0; i <= GOAL; i++) { g.globalAlpha = i <= best || !best && !i ? 1 : .45; sprite(g, i, 24 + i * 37, api.H - 16, 10); g.globalAlpha = 1; if (i < GOAL) api.text(g, '›', 42 + i * 37, api.H - 17, 14, '#fff4dc', { ...FONT, line: 0 }); }
        } else {
          panel(g, 10, 14, 118, api.H - 28); api.text(g, 'Crecen así', 69, 32, 14, '#fcd962', { ...FONT, line: 0 });
          for (let i = 0; i <= GOAL; i++) { g.globalAlpha = i <= best ? 1 : .55; sprite(g, i, 36, 60 + i * 38, 11); api.text(g, NAMES[i], 56, 60 + i * 38, 14, i === GOAL ? '#fcd962' : '#fff4dc', { ...FONT, line: 0, align: 'left' }); g.globalAlpha = 1; }
          panel(g, api.W - 118, 14, 104, 58); api.text(g, 'Puntos', api.W - 66, 32, 13, '#d3bfa9', { ...FONT, line: 0 }); api.text(g, String(score), api.W - 66, 52, 20, '#fcd962', { ...FONT, line: 0 });
          panel(g, api.W - 118, 82, 104, 70); api.text(g, 'Sigue', api.W - 66, 98, 13, '#d3bfa9', { ...FONT, line: 0 }); sprite(g, next, api.W - 66, 126, 13);
        }
      },
      debug: () => ({ plants, now, next, score, best, danger, JX, JW, setAim: x => { aim = x; }, ready }),
    };
  },
});
