/* Minidemo de Zarpas y Migas: tres oleadas, un camino y dos bandos que se colocan al revés.
   Costes, daños, Territorio y Cuadrilla salen de los datos del juego. */
NTAVDemo.define('zarpas-y-migas', {
  name: 'Zarpas y Migas',
  goal: 'Defiende la casa durante tres rondas. Elige bando: cada uno se coloca al revés.',
  intro: 'Los gatos rinden más separados. Los ratones, más juntos. Colócalos junto al camino y para la oleada.',
  outro: 'El juego tiene dos campañas de quince mapas, treinta tropas con mejoras, héroes y jefes.',
  keys: 'Elige una tropa y haz clic en el mapa. Teclado: 1, 2, 3, flechas y espacio.',
  touch: 'Elige una tropa abajo y toca el mapa para colocarla.',
  images: ['zm.webp'],
  wide: [1000, 600], tall: [600, 760],
  keymap: { Digit1: 'a', Digit2: 'b', Digit3: 'c', Enter: 'go', Space: 'put', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' },
  modes: [{ id: 'gatos', name: 'Jugar con los gatos' }, { id: 'ratones', name: 'Jugar con los ratones' }],
  buttons: mode => [
    ...(mode === 'ratones' ? ['Pipo · 70', 'Grapa · 110', 'Chispa · 160'] : ['Nata · 150', 'Bigotón · 220', 'Brasa · 260']).map((label, i) => ({ id: 'abc'[i], label })),
    { id: 'go', label: 'Empezar ronda 1', big: true },
  ],

  start(api, mode = 'gatos') {
    const { clamp, rand } = api, cats = mode !== 'ratones';
    const UNITS = cats ? [
      { id: 'a', name: 'Nata', row: 0, cost: 150, dmg: 15, every: .75, range: 165, kind: 'arrow', about: 'Nata, arquera: dispara lejos.' },
      { id: 'b', name: 'Bigotón', row: 1, cost: 220, dmg: 12, every: 1.05, range: 92, kind: 'melee', hits: 3, about: 'Don Bigotón: golpea a tres a la vez, de cerca.' },
      { id: 'c', name: 'Brasa', row: 2, cost: 260, dmg: 20, every: 1.7, range: 145, kind: 'bomb', area: 58, about: 'Brasa, maga: bolas de fuego que dañan en grupo.' },
    ] : [
      { id: 'a', name: 'Pipo', row: 3, cost: 70, dmg: 9.5, every: .85, range: 135, kind: 'stone', about: 'Pipo, hondero: barato, pero solo no hace casi nada.' },
      { id: 'b', name: 'Grapa', row: 4, cost: 110, dmg: 32, every: 2.2, range: 115, kind: 'trap', about: 'Grapa, trampera: pone cepos que frenan.' },
      { id: 'c', name: 'Chispa', row: 5, cost: 160, dmg: 70, every: 3.7, range: 180, kind: 'bomb', area: 40, about: 'Chispa, inventora: catapulta lenta y fuerte.' },
    ];
    const FOES = cats ? [{ row: 6, hp: 44, v: 60 }, { row: 7, hp: 32, v: 110 }, { row: 8, hp: 330, v: 44 }] : [{ row: 9, hp: 62, v: 46 }, { row: 10, hp: 44, v: 82 }, { row: 11, hp: 210, v: 40 }];
    const WAVES = [[[0, 10, .9]], [[0, 12, .6], [1, 10, .45]], [[0, 12, .5], [2, 3, 1.6], [1, 12, .38], [2, 4, 1.4]]];
    const PATH = api.tall
      ? [[-30, 120], [470, 120], [470, 290], [120, 290], [120, 470], [480, 470], [480, 630], [250, 630], [250, 790]]
      : [[-30, 130], [300, 130], [300, 420], [540, 420], [540, 170], [780, 170], [780, 450], [1030, 450]];
    const WIDTH = 54, SIZE = 100;
    const segs = PATH.slice(1).map((b, i) => { const a = PATH[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, len }; });
    const total = segs.reduce((s, q) => s + q.len, 0);
    const at = d => { for (const s of segs) { if (d <= s.len) { const k = d / s.len; return { x: s.a[0] + (s.b[0] - s.a[0]) * k, y: s.a[1] + (s.b[1] - s.a[1]) * k, dx: Math.sign(s.b[0] - s.a[0]) }; } d -= s.len; } const e = PATH[PATH.length - 1]; return { x: e[0], y: e[1], dx: 0 }; };
    const toPath = q => Math.min(...segs.map(s => { const vx = s.b[0] - s.a[0], vy = s.b[1] - s.a[1], k = clamp(((q.x - s.a[0]) * vx + (q.y - s.a[1]) * vy) / (s.len * s.len)); return Math.hypot(q.x - s.a[0] - vx * k, q.y - s.a[1] - vy * k); }));

    let money = cats ? 460 : 400, lives = 9, wave = 0, running = false, queue = [], clock = 0, units = [], foes = [], shots = [], traps = [], booms = [], pickd = UNITS[0], cur = null, waitEnd = 0, kills = 0;
    const HUD = 50;

    /* El corazón del juego: Territorio para gatos, Cuadrilla para ratones */
    const others = (q, r, self) => units.filter(u => u !== self && Math.hypot(u.x - q.x, u.y - q.y) < r).length;
    const bonus = (q, self, kind) => (cats ? (others(q, 125, self) ? 0 : .4) : Math.min(5, others(q, 90, self)) * .12 * (kind === 'bomb' ? 1.5 : 1));
    const valid = q => q.x > 34 && q.x < api.W - 34 && q.y > HUD + 40 && q.y < api.H - 20 && toPath(q) > WIDTH / 2 + 20 && !units.some(u => Math.hypot(u.x - q.x, u.y - q.y) < 46);
    const pct = b => `+${Math.round(b * 100)} %`;

    function buttons() {
      for (const u of UNITS) api.button(u.id, { on: pickd === u, off: money < u.cost && pickd !== u });
      api.button('go', { label: running || wave > 2 ? `Ronda ${wave} en marcha` : `Empezar ronda ${wave + 1}`, off: running || wave > 2 || !units.length, glow: !running && units.length > 1 && money < UNITS[0].cost });
    }
    function place(q) {
      if (money < pickd.cost) { api.float('Faltan monedas', q.x, q.y - 20, '#fff', 22); api.sfx('bad'); return; }
      if (!valid(q)) { api.float(toPath(q) <= WIDTH / 2 + 20 ? 'En el camino no' : 'Aquí no cabe', q.x, q.y - 20, '#fff', 22); api.sfx('bad'); return; }
      const before = units.map(u => bonus(u, u, u.kind)), u = { ...pickd, x: q.x, y: q.y, cd: rand(.3), act: 0, face: 1, pop: .25 };
      units.push(u); money -= pickd.cost; api.sfx('good');
      const b = bonus(u, u, u.kind);
      api.float(b ? `${cats ? 'Territorio' : 'Cuadrilla'} ${pct(b)}` : cats ? 'Sin territorio' : 'Sin cuadrilla', q.x, q.y - 62, b ? '#ffe28a' : '#ffb3a0', 24, 1.5);
      units.forEach((o, i) => { if (o === u) return; const n = bonus(o, o, o.kind); if (n !== before[i]) api.float(n > before[i] ? pct(n) : 'Pierde el bono', o.x, o.y - 62, n > before[i] ? '#ffe28a' : '#ffb3a0', 20, 1.5); });
    }
    function go() {
      if (running || wave > 2 || !units.length) return;
      running = true; queue = []; clock = 0; let t = .4;
      for (const [k, n, gap] of WAVES[wave]) for (let i = 0; i < n; i++) { queue.push({ k, t }); t += gap; }
      wave++; api.sfx('tap');
    }
    function hurt(f, n) {
      if (f.dead) return;
      f.hp -= n; f.hit = .12;
      if (f.hp <= 0) { f.dead = true; kills++; money += 2; booms.push({ x: f.x, y: f.y - 14, r: 24, t: 0, c: '#fff6df' }); }
    }
    const splash = (x, y, r, n) => { booms.push({ x, y, r, t: 0, c: '#ff9a3c' }); foes.forEach(f => { if (Math.hypot(f.x - x, f.y - y) < r + 10) hurt(f, n); }); api.sfx('hit'); };

    function update(dt) {
      if (cur) { cur.x = clamp(cur.x + ((api.held.right ? 1 : 0) - (api.held.left ? 1 : 0)) * 320 * dt, 34, api.W - 34); cur.y = clamp(cur.y + ((api.held.down ? 1 : 0) - (api.held.up ? 1 : 0)) * 320 * dt, HUD + 40, api.H - 20); }
      if (running) { clock += dt; while (queue[0]?.t <= clock) { const q = queue.shift(), k = FOES[q.k]; foes.push({ ...k, k: q.k, max: k.hp, d: 0, x: -30, y: 0, slow: 0, hit: 0, w: rand(4), dx: 1 }); } }
      for (const f of foes) {
        f.slow -= dt; f.hit -= dt; f.d += f.v * (f.slow > 0 ? .45 : 1) * dt; f.w += dt * f.v / 9; const q = at(f.d); f.x = q.x; f.y = q.y; if (q.dx) f.dx = q.dx;
        if (f.d >= total) { f.dead = true; lives -= f.k === 2 ? 3 : 1; api.sfx('bad'); api.float(f.k === 2 ? '-3 vidas' : '-1 vida', clamp(f.x, 60, api.W - 60), clamp(f.y, 90, api.H - 40), '#ff8f7a', 24); }
      }
      for (const u of units) {
        u.cd -= dt * (1 + bonus(u, u, u.kind)); u.act -= dt; u.pop -= dt;
        if (u.cd > 0) continue;
        const near = foes.filter(f => !f.dead && f.d > 0 && Math.hypot(f.x - u.x, f.y - u.y) < u.range).sort((a, b) => b.d - a.d);
        if (u.kind === 'trap') {
          if (!running || traps.filter(t => t.u === u).length >= 3) continue;
          const spots = []; for (let d = 20; d < total; d += 18) { const q = at(d); if (Math.hypot(q.x - u.x, q.y - u.y) < u.range && !traps.some(t => Math.hypot(t.x - q.x, t.y - q.y) < 30)) spots.push(q); }
          if (!spots.length) continue;
          const q = api.pick(spots); traps.push({ u, x: q.x, y: q.y, t: 0 }); u.cd = u.every; u.act = .3; u.face = q.x < u.x ? -1 : 1; continue;
        }
        if (!near.length) continue;
        u.cd = u.every; u.act = .3; u.face = near[0].x < u.x ? -1 : 1;
        if (u.kind === 'melee') { near.slice(0, u.hits).forEach(f => hurt(f, u.dmg)); booms.push({ x: u.x + u.face * 34, y: u.y - 18, r: 34, t: 0, c: '#fff6df', slash: u.face }); api.sfx('hit'); } else { shots.push({ x: u.x + u.face * 16, y: u.y - 26, sx: u.x + u.face * 16, sy: u.y - 26, f: near[0], tx: near[0].x, ty: near[0].y, u, t: 0, dur: u.kind === 'bomb' ? (cats ? .4 : .75) : .22 }); api.sfx('shot'); }
      }
      for (const s of shots) {
        if (!s.f.dead) { s.tx = s.f.x; s.ty = s.f.y - 12; } s.t += dt; const k = clamp(s.t / s.dur); s.x = s.sx + (s.tx - s.sx) * k; s.y = s.sy + (s.ty - s.sy) * k - (s.u.kind === 'bomb' ? Math.sin(k * Math.PI) * (cats ? 14 : 70) : 0);
        if (k >= 1) { s.done = true; if (s.u.kind === 'bomb') splash(s.tx, s.ty, s.u.area, s.u.dmg); else hurt(s.f, s.u.dmg); }
      }
      for (const t of traps) { t.t += dt; if (t.t < .4) continue; const f = foes.find(o => !o.dead && Math.hypot(o.x - t.x, o.y - t.y) < 18); if (f) { t.done = true; f.slow = 1.5; hurt(f, t.u.dmg); booms.push({ x: t.x, y: t.y, r: 20, t: 0, c: '#cfd6e6' }); api.sfx('hit'); } }
      booms.forEach(b => { b.t += dt; }); booms = booms.filter(b => b.t < .3); shots = shots.filter(s => !s.done); traps = traps.filter(t => !t.done); foes = foes.filter(f => !f.dead);
      if (lives <= 0) { lives = 0; api.end(false, 'Se colaron en la casa', cats ? 'Prueba a separar a los gatos: solos rinden un 40 % más.' : 'Prueba a juntar a los ratones: cada vecino suma un 12 %.'); return; }
      if (running && !queue.length && !foes.length) {
        running = false; const prize = 70 + 8 * wave + 60; money += prize;
        if (wave === 3) waitEnd = .01; else { api.float(`¡Ronda superada! +${prize}`, api.W / 2, api.H / 2, '#ffe28a', 34, 1.8); api.sfx('great'); }
      }
      if (waitEnd && (waitEnd += dt) > .7) api.end(true, cats ? 'La casa sigue siendo de los gatos' : 'La despensa es de los ratones', `Paraste a ${kills} invasores y te quedan ${lives} vidas. ${cats ? 'Con los ratones tendrás que hacer justo lo contrario.' : 'Con los gatos tendrás que hacer justo lo contrario.'}`);
      buttons();
      api.hint(!units.length ? pickd.about + ' Toca un sitio junto al camino.'
        : units.length === 1 ? (cats ? 'Los gatos solos en su territorio atacan un 40 % más rápido. Pon el siguiente lejos.' : 'Los ratones se animan entre ellos: pon el siguiente pegado a este.')
        : !running && wave === 0 ? 'Cuando estés listo, empieza la ronda.'
        : !running ? `Tienes ${money} monedas. Refuerza la defensa antes de la ronda ${wave + 1}.`
        : wave === 3 ? 'Última ronda: vienen los pesados.' : pickd.about);
    }

    /* Mapa: el suelo de la casa y el camino de alfombra, dibujado una vez */
    const bg = document.createElement('canvas'); bg.width = api.W * 1.5; bg.height = api.H * 1.5;
    (function () {
      const g = bg.getContext('2d'); g.scale(1.5, 1.5);
      const wood = cats ? ['#c98f55', '#c2864c', '#d09961'] : ['#8f6a58', '#87624f', '#997464'];
      g.fillStyle = wood[0]; g.fillRect(0, 0, api.W, api.H);
      for (let y = 0, i = 0; y < api.H; y += 40, i++) for (let x = -((i * 97) % 190); x < api.W; x += 190) { g.fillStyle = wood[(i * 2 + Math.round(x / 190) + 20) % 3]; g.fillRect(x, y, 188, 38); g.fillStyle = 'rgba(60,25,10,.16)'; g.fillRect(x + 22, y + 12, 90, 2); g.fillRect(x + 70, y + 26, 70, 2); }
      // Rayo de sol: lo que defienden los dos bandos
      g.save(); g.globalAlpha = .2; g.fillStyle = '#fff0a8'; g.beginPath(); g.moveTo(api.W * .62, 0); g.lineTo(api.W * .84, 0); g.lineTo(api.W * .56, api.H); g.lineTo(api.W * .26, api.H); g.fill(); g.restore();
      g.lineJoin = 'round'; g.lineCap = 'butt';
      for (const [c, w] of [['#3a1420', WIDTH + 12], ['#f0c76a', WIDTH + 6], ['#8e2740', WIDTH - 2], ['#a53450', WIDTH - 18]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); PATH.forEach(q => g.lineTo(...q)); g.stroke(); }
      g.setLineDash([10, 16]); g.strokeStyle = '#f0c76a'; g.lineWidth = 3; g.beginPath(); PATH.forEach(q => g.lineTo(...q)); g.stroke();
    })();
    const sprite = (g, row, col, x, y, face, s = SIZE) => { g.save(); g.translate(x, y); g.scale(face, 1); g.drawImage(api.img.zm, col * 150, row * 150, 150, 150, -s * .488, -s * .853, s, s); g.restore(); };
    buttons();
    return {
      press(id) {
        const u = UNITS.find(o => o.id === id);
        if (u) { pickd = u; api.sfx('tap'); if (!cur) cur = { x: api.W / 2, y: api.H / 2 }; buttons(); }
        if (id === 'go') go();
        if (['left', 'right', 'up', 'down', 'put'].includes(id) && !cur) cur = { x: api.W / 2, y: api.H / 2 };
        if (id === 'put') place(cur);
      },
      down(q) { cur = { x: q.x, y: q.y }; },
      move(q, pressed) { if (pressed || !q.touch) cur = { x: q.x, y: q.y }; },
      up(q) { if (q.y > HUD) place(q); if (q.touch) cur = null; },
      update,
      draw(g) {
        g.drawImage(bg, 0, 0, api.W, api.H);
        for (const t of traps) { g.fillStyle = '#2b1a1e'; g.beginPath(); g.ellipse(t.x, t.y, 13, 9, 0, 0, 7); g.fill(); g.strokeStyle = '#cfd6e6'; g.lineWidth = 3; g.setLineDash([4, 3]); g.stroke(); g.setLineDash([]); }
        // Alcance y zona de bono donde se va a colocar
        if (cur && money >= pickd.cost && !waitEnd) {
          const ok = valid(cur), b = bonus(cur, null, pickd.kind), r = cats ? 125 : 90;
          g.fillStyle = ok ? 'rgba(255,255,255,.14)' : 'rgba(255,60,40,.2)'; g.beginPath(); g.arc(cur.x, cur.y, pickd.range, 0, 7); g.fill();
          g.strokeStyle = b ? '#ffe28a' : '#ffb3a0'; g.lineWidth = 3; g.setLineDash([9, 7]); g.beginPath(); g.arc(cur.x, cur.y, r, 0, 7); g.stroke(); g.setLineDash([]);
          if (!cats) units.forEach(u => { if (Math.hypot(u.x - cur.x, u.y - cur.y) < 90) { g.beginPath(); g.moveTo(u.x, u.y - 14); g.lineTo(cur.x, cur.y - 14); g.stroke(); } });
          g.globalAlpha = ok ? .75 : .35; sprite(g, pickd.row, 0, cur.x, cur.y, 1); g.globalAlpha = 1;
          if (ok) api.text(g, b ? pct(b) : 'Sin bono', cur.x, cur.y - 72, 24, b ? '#ffe28a' : '#ffb3a0');
        }
        if (!cats) { g.strokeStyle = 'rgba(255,226,138,.55)'; g.lineWidth = 3; units.forEach((u, i) => units.slice(i + 1).forEach(o => { if (Math.hypot(u.x - o.x, u.y - o.y) < 90) { g.beginPath(); g.moveTo(u.x, u.y); g.lineTo(o.x, o.y); g.stroke(); } })); }
        const list = [...units.map(u => ({ u, y: u.y })), ...foes.map(f => ({ f, y: f.y + 12 }))].sort((a, b) => a.y - b.y);
        for (const { u, f } of list) {
          const o = u || f; g.fillStyle = 'rgba(40,12,16,.3)'; g.beginPath(); g.ellipse(o.x, (u ? 0 : 12) + o.y, 22, 8, 0, 0, 7); g.fill();
          if (u) {
            const b = bonus(u, u, u.kind); if (b) { g.strokeStyle = '#ffe28a'; g.lineWidth = 3; g.beginPath(); g.ellipse(u.x, u.y, 28, 11, 0, 0, 7); g.stroke(); }
            sprite(g, u.row, u.act > .18 ? 3 : u.cd < .15 && running ? 2 : Math.floor(api.time * 2 + u.x) % 2, u.x, u.y, u.face, SIZE * (1 + Math.max(0, u.pop)));
          } else {
            sprite(g, f.row, Math.floor(f.w) % 4, f.x, f.y + 12, f.dx, f.k === 2 ? 112 : 84);
            if (f.hp < f.max) { g.fillStyle = '#2b1018'; g.fillRect(f.x - 19, f.y - 58, 38, 7); g.fillStyle = f.slow > 0 ? '#9fd4ff' : '#ff6b5a'; g.fillRect(f.x - 18, f.y - 57, 36 * f.hp / f.max, 5); }
          }
        }
        for (const s of shots) {
          if (s.u.kind === 'arrow') { const a = Math.atan2(s.ty - s.sy, s.tx - s.sx); g.strokeStyle = '#5a3420'; g.lineWidth = 4; g.beginPath(); g.moveTo(s.x - Math.cos(a) * 18, s.y - Math.sin(a) * 18); g.lineTo(s.x, s.y); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(s.x, s.y, 3, 0, 7); g.fill(); } else { const big = s.u.kind === 'bomb'; g.fillStyle = big && cats ? '#ff7a2c' : '#4a3a3a'; g.beginPath(); g.arc(s.x, s.y, big ? 9 : 5, 0, 7); g.fill(); if (big && cats) { g.fillStyle = '#ffe28a'; g.beginPath(); g.arc(s.x, s.y, 5, 0, 7); g.fill(); } }
        }
        for (const b of booms) { g.globalAlpha = 1 - b.t / .3; g.strokeStyle = b.c; g.lineWidth = 6; g.beginPath(); if (b.slash) g.arc(b.x - b.slash * 26, b.y, b.r, b.slash > 0 ? -1 : 2.1, b.slash > 0 ? 1 : 4.2); else g.arc(b.x, b.y, b.r * (.4 + b.t * 2), 0, 7); g.stroke(); }
        g.globalAlpha = 1;
        api.drawFloats(g);
        g.fillStyle = '#5e1628'; g.fillRect(0, 0, api.W, HUD); g.fillStyle = '#ffc95c'; g.fillRect(0, HUD, api.W, 3);
        const f = { line: 0, weight: 800 }; api.text(g, `${money} monedas`, 18, 26, 24, '#ffc95c', { ...f, align: 'left' }); api.text(g, `Ronda ${Math.max(1, wave)} de 3`, api.W / 2, 26, 22, '#fff3d9', f); api.text(g, `${lives} vidas`, api.W - 18, 26, 24, lives < 4 ? '#ff9a8a' : '#fff3d9', { ...f, align: 'right' });
      },
      debug: () => ({ money, lives, wave, running, units, foes, valid, place, go, at, total, toPath, UNITS, pick: i => { pickd = UNITS[i]; } }),
    };
  },
});
