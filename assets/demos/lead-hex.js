/* Minidemo de Lead & Hex: una noche corta en cada modo.
   Realista: plantarse dispara más rápido. Mágico: la estela cierra círculos que atrapan. */
NTAVDemo.define('lead-hex', {
  name: 'Lead & Hex',
  goal: 'Aguanta hasta que amanezca. Prueba los dos modos: se juegan distinto.',
  intro: 'Elige un modo. En el realista te plantas y disparas; en el mágico encierras zombis con tu estela.',
  outro: 'En el juego la noche dura diez minutos, con más armas, mapas y jefes.',
  keys: 'Teclado: flechas o WASD para moverte. Con el ratón, mantén pulsado hacia donde quieras ir.',
  touch: 'Pon el dedo en cualquier parte y arrástralo para moverte. Suéltalo para quedarte quieto.',
  images: ['lh.webp', 'lh-real.webp', 'lh-magia.webp'], pixel: true,
  wide: [640, 380], tall: [360, 440],
  keymap: { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' },
  modes: [{ id: 'real', name: 'Modo realista' }, { id: 'magia', name: 'Modo mágico' }],

  start(api, mode) {
    const { clamp, rand } = api, real = mode !== 'magia';
    const AW = 960, AH = 800, NIGHT = 50;
    const FONT = { weight: 700, stroke: '#0b0e10' };
    const FIRME = { delay: .5, rate: 1.7, range: 1.25, drain: 1 / (4 * 1.3), refill: 1 / 4, armor: .8 };
    const CIRC = { life: 5.4, step: 9, area: 4500, snap: 13, path: 170, dmg: 40 };
    const KIND = [{ hp: 26, v: 36, r: 11, dmg: 9 }, { hp: 15, v: 70, r: 10, dmg: 7 }, { hp: 120, v: 27, r: 17, dmg: 18 }];
    const p = { x: AW / 2, y: AH / 2, hp: 100, inv: 0, still: 0, firme: false, pulso: 1, spent: false, face: 1, walk: 0, cd: 0, flash: 0 };
    let foes = [], shots = [], trail = [], loops = [], bits = [], kills = 0, spawn = 0, stick = null, level = 0, bestCircle = 0, circles = 0, planted = 0, over = 0, waves = 0;
    const speed = real ? 118 : 126, ink = real ? '#ffc247' : '#c78bff';

    function add(k) {
      const a = rand(6.28), d = Math.hypot(api.W, api.H) / 2 + 26;
      let x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      // Si cae fuera del mapa, entra por el lado contrario
      if (x < 0 || x > AW) x = p.x - Math.cos(a) * d; if (y < 0 || y > AH) y = p.y - Math.sin(a) * d;
      const t = KIND[k]; foes.push({ k, x: clamp(x, 0, AW), y: clamp(y, 0, AH), hp: t.hp, ...{ v: t.v * rand(.85, 1.15), r: t.r, dmg: t.dmg }, hit: 0, w: rand(6), kx: 0, ky: 0 });
    }
    function hurt(f, n, x, y, push = 60) {
      if (f.dead) return;
      f.hp -= n; f.hit = .1; const d = Math.hypot(f.x - x, f.y - y) || 1; f.kx = (f.x - x) / d * push; f.ky = (f.y - y) / d * push;
      if (f.hp <= 0) { f.dead = true; kills++; for (let i = 0; i < 7; i++) bits.push({ x: f.x, y: f.y - 8, vx: rand(-70, 70), vy: rand(-90, 10), t: 0, c: real ? api.pick(['#7f9a57', '#5a7040', '#8a3a34']) : api.pick(['#e8e2c8', '#c78bff', '#7de8d8']) }); }
    }
    function shoot(dt) {
      p.cd -= dt * (p.firme ? FIRME.rate : 1);
      if (p.cd > 0) return;
      const reach = (real ? 165 : 130) * (p.firme ? FIRME.range : 1);
      let t = null, best = reach;
      for (const f of foes) { const d = Math.hypot(f.x - p.x, f.y - p.y); if (d < best) { best = d; t = f; } }
      if (!t) return;
      p.cd = real ? [.42, .34, .28][level] : 1;      // la magia lleva un dardo flojo; lo fuerte es el círculo
      p.face = t.x < p.x ? -1 : 1; p.flash = .05; api.sfx('shot');
      const a = Math.atan2(t.y - 6 - (p.y - 8), t.x - p.x);
      for (const k of real && level > 1 ? [-.12, 0, .12] : [0]) shots.push({ x: p.x + Math.cos(a) * 12, y: p.y - 8 + Math.sin(a) * 12, vx: Math.cos(a + k) * 420, vy: Math.sin(a + k) * 420, t: 0, hits: real && level > 0 ? 2 : 1, seen: [] });
    }

    /* Estela mágica: al cruzarla se cierra un círculo */
    function weave(dt) {
      trail.forEach(q => { q.t += dt; }); while (trail[0]?.t > CIRC.life) trail.shift();
      const l = trail[trail.length - 1];
      if (l && Math.hypot(l.x - p.x, l.y - p.y) < CIRC.step) return;
      trail.push({ x: p.x, y: p.y, t: 0 });
      let path = 0;
      for (let i = trail.length - 2; i >= 0; i--) {
        path += Math.hypot(trail[i].x - trail[i + 1].x, trail[i].y - trail[i + 1].y);
        if (path < CIRC.path || Math.hypot(trail[i].x - p.x, trail[i].y - p.y) > CIRC.snap) continue;
        const pts = trail.slice(i);
        let area = 0; pts.forEach((q, k) => { const n = pts[(k + 1) % pts.length]; area += q.x * n.y - n.x * q.y; });
        if (Math.abs(area) / 2 < CIRC.area) continue;
        close(pts); trail = []; return;
      }
    }
    const inside = (f, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if (a.y > f.y !== b.y > f.y && f.x < (b.x - a.x) * (f.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
    function close(pts) {
      const got = foes.filter(f => inside(f, pts)), cx = pts.reduce((s, q) => s + q.x, 0) / pts.length, cy = pts.reduce((s, q) => s + q.y, 0) / pts.length;
      const dmg = CIRC.dmg * (1 + Math.min(1.5, got.length * .1)) * (1 + level * .25);
      got.forEach(f => hurt(f, dmg, cx, cy, -40));
      loops.push({ pts, t: 0 }); circles++; bestCircle = Math.max(bestCircle, got.length);
      if (got.length) { api.float(got.length > 1 ? `¡${got.length} atrapados!` : 'Atrapado', cx, cy - 10, '#e9c8ff', 18, 1.1); api.sfx(got.length > 2 ? 'great' : 'smash'); } else api.sfx('tap');
    }

    function update(dt) {
      if (over) { if ((over += dt) > 1.5) api.end(true, 'Amaneció', `Sobreviviste con ${kills} zombis menos. ${real ? 'Ahora prueba el modo mágico: ahí no hay pistola.' : `Tu mejor círculo atrapó a ${bestCircle}. ¿Y sin magia?`}`); }
      let mx = (api.held.right ? 1 : 0) - (api.held.left ? 1 : 0), my = (api.held.down ? 1 : 0) - (api.held.up ? 1 : 0);
      if (stick && !mx && !my) {
        const from = stick.touch ? { x: stick.ax, y: stick.ay } : { x: p.x - cam().x, y: p.y - cam().y }, dx = stick.x - from.x, dy = stick.y - from.y;
        if (Math.hypot(dx, dy) > 8) { mx = dx; my = dy; }
      }
      const m = Math.hypot(mx, my), moving = m > 0;
      if (moving) { p.x = clamp(p.x + mx / m * speed * dt, 14, AW - 14); p.y = clamp(p.y + my / m * speed * dt, 24, AH - 10); if (mx) p.face = mx < 0 ? -1 : 1; p.walk += dt * 9; } else p.walk = 0;
      p.inv -= dt; p.flash -= dt;
      const t = api.time;
      if (real) {
        p.still = moving ? 0 : p.still + dt;
        if (moving) { p.firme = false; p.spent = false; }
        if (!p.firme && !p.spent && p.still >= FIRME.delay && p.pulso > .05) { p.firme = true; planted++; api.sfx('good'); api.float('¡Firme!', p.x, p.y - 34, '#ffe28a', 16, .8); foes.forEach(f => { const d = Math.hypot(f.x - p.x, f.y - p.y); if (d < 70) hurt(f, 4, p.x, p.y, 260); }); }
        if (p.firme) { p.pulso -= FIRME.drain * dt; if (p.pulso <= 0) { p.pulso = 0; p.firme = false; p.spent = true; api.sfx('bad'); } } else p.pulso = Math.min(1, p.pulso + FIRME.refill * dt * (moving ? 1 : .3));
        shoot(dt);
      } else { weave(dt); shoot(dt); }
      // La noche aprieta poco a poco
      if (!over && (spawn -= dt) <= 0 && foes.length < 70) {
        const k = t / NIGHT; spawn = (1.15 - .6 * k) * (real ? 1 : 1.6); waves++;
        for (let i = 0; i < 1 + Math.floor(k * (real ? 2.2 : 1.5)); i++) add(waves > 16 && waves % 11 === 0 && !i ? 2 : rand() < .12 + k * .25 && t > 9 ? 1 : 0);
      }
      const want = kills >= 45 ? 2 : kills >= 15 ? 1 : 0;
      if (want > level) { level = want; api.float(real ? ['', 'Balas que atraviesan', 'Triple disparo'][level] : ['', 'Hechizo más fuerte', 'Hechizo al máximo'][level], p.x, p.y - 46, ink, 16, 1.6); api.sfx('great'); }
      for (const f of foes) {
        const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy) || 1;
        f.x += (dx / d * f.v + f.kx) * dt; f.y += (dy / d * f.v + f.ky) * dt; f.kx *= .9; f.ky *= .9; f.hit -= dt; f.w += dt * f.v / 9; f.face = dx < 0 ? -1 : 1;
        if (d < f.r + 8 && p.inv <= 0 && !over) { p.hp -= f.dmg * (p.firme ? FIRME.armor : real ? 1 : .5); p.inv = .55; hurt(f, 0, p.x, p.y, 220); api.sfx('hit'); }
      }
      for (let i = 0; i < foes.length; i++) for (let j = i + 1; j < foes.length; j++) { const a = foes[i], b = foes[j], dx = b.x - a.x, dy = b.y - a.y, r = (a.r + b.r) * .8; if (Math.abs(dx) < r && Math.abs(dy) < r) { const d = Math.hypot(dx, dy) || 1; if (d < r) { const k = (r - d) / d * .2; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } } }
      for (const s of shots) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; for (const f of foes) if (s.hits > 0 && !f.dead && !s.seen.includes(f) && Math.hypot(f.x - s.x, f.y - 6 - s.y) < f.r + 4) { s.hits--; s.seen.push(f); hurt(f, 12, s.x - s.vx, s.y - s.vy, 70); } }
      shots = shots.filter(s => s.t < .6 && s.hits > 0); foes = foes.filter(f => !f.dead);
      bits.forEach(b => { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 260 * dt; }); bits = bits.filter(b => b.t < .5);
      loops.forEach(l => { l.t += dt; }); loops = loops.filter(l => l.t < .6);
      if (p.hp <= 0 && !over) { p.hp = 0; api.end(false, 'La noche pudo contigo', `Aguantaste ${Math.floor(t)} de ${NIGHT} segundos. ${real ? 'Muévete para recargar y plántate solo cuando te convenga.' : 'Dibuja círculos amplios alrededor del grupo, sin chocar con él.'}`); }
      if (t >= NIGHT && !over) { over = .01; const n = kills; foes.forEach(f => hurt(f, 999, p.x, p.y)); kills = n; api.sfx('great'); }
      api.hint(over ? 'Sale el sol.' : real
        ? (p.spent ? 'Se acabó el aguante. Muévete para recuperarlo.' : p.firme ? 'Firme: disparas más rápido y más lejos. La barra amarilla dice cuánto te queda.' : planted < 2 ? 'Disparas solo. Quédate quieto medio segundo para plantarte.' : p.pulso < .3 ? 'Sigue andando: la barra se llena mientras te mueves.' : 'Busca un hueco y plántate otra vez.')
        : (circles < 2 ? 'Tu dardo casi no hace daño. Camina en círculo y cruza tu propia estela para cerrarlo.' : bestCircle < 3 ? 'Todo lo que queda dentro cae. Junta varios y rodéalos.' : 'Cuantos más atrapas a la vez, más daño hace el círculo.'));
    }
    const cam = () => ({ x: Math.round(clamp(p.x - api.W / 2, 0, AW - api.W)), y: Math.round(clamp(p.y - api.H / 2, 0, AH - api.H)) });
    function sprite(g, row, frame, x, y, face, white) { g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(face, 1); g.drawImage(api.img.lh, ((white ? 4 : 0) + frame) * 34, row * 36, 34, 36, -17, -34, 34, 36); g.restore(); }

    // Zombis ya en camino, para que la noche empiece con movimiento
    for (let i = 0; i < 4; i++) add(0);
    return {
      down(q) { stick = { ax: q.x, ay: q.y, x: q.x, y: q.y, touch: q.touch }; },
      move(q, pressed) { if (pressed && stick) { stick.x = q.x; stick.y = q.y; const d = Math.hypot(q.x - stick.ax, q.y - stick.ay); if (d > 44) { stick.ax = q.x - (q.x - stick.ax) / d * 44; stick.ay = q.y - (q.y - stick.ay) / d * 44; } } },
      up() { stick = null; },
      update,
      draw(g) {
        const c = cam(), W = api.W, H = api.H;
        g.save(); g.translate(-c.x, -c.y);
        g.drawImage(real ? api.img['lh-real'] : api.img['lh-magia'], 0, 0, AW, AH);
        if (p.firme) { const r = 165 * FIRME.range; g.strokeStyle = 'rgba(255,194,71,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,194,71,.16)'; g.beginPath(); g.ellipse(p.x, p.y, 26, 12, 0, 0, 7); g.fill(); g.strokeStyle = '#ffc247'; g.stroke(); }
        for (const l of loops) { g.globalAlpha = 1 - l.t / .6; g.fillStyle = '#a45cff'; g.beginPath(); l.pts.forEach(q => g.lineTo(q.x, q.y)); g.closePath(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); }
        g.globalAlpha = 1;
        for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; g.globalAlpha = clamp((CIRC.life - a.t) / 1.5, 0, 1); for (const [col, w] of [['#6d2fd0', 7], ['#e3b8ff', 3]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } }
        g.globalAlpha = 1;
        const all = foes.slice(); all.push(p); all.sort((a, b) => a.y - b.y);
        for (const f of all) {
          g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(f.x, f.y - 1, f.r || 9, 4, 0, 0, 7); g.fill();
          if (f === p) {
            if (p.inv > 0 && api.time % .12 < .05) continue;
            sprite(g, real ? 0 : 1, Math.floor(p.walk) % 4, p.x, p.y, p.face, p.inv > .45);
            if (p.flash > 0) { g.fillStyle = real ? '#ffe28a' : '#e3b8ff'; g.fillRect(p.x + p.face * 14 - 3, p.y - 12, 7, 6); }
          } else sprite(g, (real ? 2 : 5) + f.k, Math.floor(f.w) % 4, f.x, f.y, f.face || 1, f.hit > 0);
        }
        for (const s of shots) { g.fillStyle = real ? '#fff1b8' : '#e3b8ff'; g.fillRect(s.x - 2, s.y - 2, 4, 4); g.fillStyle = real ? 'rgba(255,194,71,.6)' : 'rgba(164,92,255,.7)'; g.fillRect(s.x - s.vx * .012 - 1, s.y - s.vy * .012 - 1, 3, 3); }
        for (const b of bits) { g.fillStyle = b.c; g.fillRect(b.x, b.y, 3, 3); }
        g.fillStyle = '#0b0e10'; g.fillRect(p.x - 19, p.y + 5, 38, real ? 11 : 6); g.fillStyle = p.hp > 35 ? '#8fd16a' : '#ff5a4a'; g.fillRect(p.x - 18, p.y + 6, 36 * p.hp / 100, 4);
        if (real) { g.fillStyle = p.firme ? '#fff1b8' : p.spent ? '#6c6552' : '#ffc247'; g.fillRect(p.x - 18, p.y + 11, 36 * p.pulso, 4); }
        api.drawFloats(g, FONT);
        g.restore();
        if (over) { g.globalAlpha = clamp(over / 1.5) * .6; g.fillStyle = '#ffd9a0'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
        if (stick?.touch) { g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.beginPath(); g.arc(stick.ax, stick.ay, 34, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(stick.x, stick.y, 14, 0, 7); g.fill(); }
        // Reloj de la noche
        const w = Math.min(260, W - 150), x = W / 2 - w / 2, k = clamp(api.time / NIGHT); g.fillStyle = '#0b0e10'; g.fillRect(x - 2, 10, w + 4, 14); g.fillStyle = '#2b3560'; g.fillRect(x, 12, w, 10); g.fillStyle = ink; g.fillRect(x, 12, w * k, 10); g.fillStyle = '#fff4cf'; g.fillRect(x + w * k - 3, 8, 6, 18);
        api.text(g, `Faltan ${Math.max(0, Math.ceil(NIGHT - api.time))} s`, W / 2, 36, 15, '#fff', FONT); api.text(g, String(kills), 12, 18, 18, ink, { ...FONT, align: 'left' }); api.text(g, 'zombis', 12, 35, 12, '#cfd3da', { ...FONT, align: 'left' });
      },
      debug: () => ({ p, foes, trail, loops, kills, circles, bestCircle, NIGHT }),
    };
  },
});
