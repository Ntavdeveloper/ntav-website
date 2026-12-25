/* Minidemo de NEON GRIND: una huida corta hasta el metro con el dron detrás.
   Salto, trucos, grind, láseres y combos en riesgo usan las reglas del juego (scripts/core/ng.gd). */
NTAVDemo.define('neon-grind', {
  name: 'NEON GRIND',
  goal: 'Llega a la estación antes de que te alcance el dron.',
  intro: 'Avanzas solo. Salta obstáculos, haz trucos en el aire y deslízate por las barandas para dejar atrás al dron.',
  outro: 'El juego completo no termina: 56 mapas, jefes cada tres etapas y muchos más trucos.',
  keys: 'Teclado: espacio salta; en el aire, flechas para los trucos; en el suelo, abajo para agacharte.',
  touch: 'Toca para saltar y desliza el dedo en el aire para un truco. Desliza abajo en el suelo para agacharte.',
  images: ['ng.webp', 'ng-ciudad.webp', 'ng-cielo.webp'], pixel: true,
  wide: [640, 360], tall: [380, 420],
  keymap: { Space: 'jump', Enter: 'jump', KeyW: 'jump', ArrowUp: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' },
  buttons: () => [{ id: 'down', label: 'Agacharse', touch: true }, { id: 'right', label: 'Truco', touch: true }, { id: 'jump', label: 'Saltar', big: true, touch: true }],

  start(api) {
    const { clamp, rand } = api;
    const GROUND = api.H - 80, PX = api.tall ? 120 : 190, SPEED = 215, GRAV = 1250, HALF = 6, LENGTH = 10600;
    const FONT = { weight: 700, stroke: '#120a2e' };
    const TYPES = { box: [0, 0, 26, 26], cone: [27, 0, 14, 18], barrier: [42, 0, 44, 24], cart: [120, 0, 40, 28] };
    const TRICKS = { right: ['Kickflip', 100], left: ['Heelflip', 100], down: ['Shuvit', 80], up: ['360 flip', 180] };

    /* Recorrido: cada tramo enseña una cosa y el final las mezcla */
    const things = [], lasers = [];
    const put = (type, x) => things.push({ type, x, w: TYPES[type][2], h: TYPES[type][3] });
    const rail = (x, n) => things.push({ type: 'rail', x, w: n * 32, h: 26 });
    const laser = (x, high) => lasers.push({ x, high, state: 0, t: 0 });
    put('cone', 700); put('box', 1120); put('cone', 1560);
    put('barrier', 2050); put('box', 2520);
    rail(3000, 9); put('box', 3700); rail(4050, 11);
    laser(4650, false); laser(5150, true); put('cone', 5700); laser(5950, true);
    put('barrier', 6450); rail(6750, 8); put('box', 7130); rail(7330, 8); put('cart', 7900);
    laser(8150, false); laser(8600, true); put('box', 9150); rail(9420, 12); put('cone', 10060);

    const p = { x: 0, y: 0, vy: 0, ground: true, coyote: 0, buffer: 0, crouch: false, trick: null, tt: 0, grind: null, bail: 0, safe: 0, land: 0, ride: 0, speed: SPEED };
    let gap = 300, chain = 0, mult = 1, chainT = 0, last = '', points = 0, best = 0, crashes = 0, shake = 0, tricksDone = 0, grinds = 0, stage = 0, gesture = null, finish = 0;
    const sparks = [];
    const sx = x => x - p.x + PX;

    function add(name, pts) {
      const same = name === last;
      chain += Math.round(pts * (same ? .6 : 1) + (same ? 0 : 40));
      mult = Math.min(8, mult + (same ? .5 : .75)); chainT = 1.8; last = name;
      api.float(name, PX + 6, GROUND - p.y - 66, '#ffd23f', 17, .9);
    }
    function bank() {
      if (!chain) return;
      const n = Math.round(chain * mult);
      points += n; best = Math.max(best, mult);
      const away = Math.min(110, 18 + n / 14);
      gap = Math.min(360, gap + away);
      api.float('+' + n, PX + 40, GROUND - 92, '#2ef2ff', 22, 1.2); api.sfx('coin');
      chain = 0; mult = 1; last = '';
    }
    function crash(why) {
      if (p.safe > 0 || p.bail > 0 || finish) return;
      crashes++; p.bail = .95; p.trick = null; p.grind = null; p.crouch = false; gap -= p.x < 3000 ? 70 : 115; shake = .3;
      if (chain) api.float('Combo perdido', PX + 40, GROUND - 96, '#ff4d6d', 18, 1.4);
      api.float(why, PX, GROUND - 66, '#fff', 17, 1.2);
      chain = 0; mult = 1; last = ''; api.sfx('bad');
    }
    const jump = () => { p.buffer = .13; };
    function doTrick(dir) {
      if (p.ground || p.grind || p.bail > 0 || p.trick) return;
      p.trick = dir; p.tt = 0; api.sfx('tap');
    }
    function update(dt) {
      shake = Math.max(0, shake - dt); p.safe -= dt; p.land -= dt; p.buffer -= dt; p.coyote -= dt;
      const goal = p.bail > 0 ? 40 : SPEED + p.x * .003 + (p.grind ? 25 : 0);
      p.speed += clamp(goal - p.speed, -600 * dt, 300 * dt);
      p.x += p.speed * dt; p.ride += dt;
      if (!finish) gap -= (p.bail > 0 ? 30 : 5.5) * dt;
      if (p.bail > 0 && (p.bail -= dt) <= 0) p.safe = 1.3;
      p.crouch = !!(api.held.down || gesture?.crouch) && p.ground && p.bail <= 0;
      if (p.ground) p.coyote = .1;
      if (p.buffer > 0 && p.coyote > 0 && p.bail <= 0) { p.vy = 470; p.ground = false; p.grind = null; p.coyote = p.buffer = 0; p.held = true; api.sfx('jump'); }
      const holding = api.held.jump || api.held.up || gesture?.held;
      if (p.held && !holding && p.vy > 0) { p.vy *= .45; p.held = false; }
      const before = p.y;
      if (!p.ground) {
        p.vy -= GRAV * (p.vy < 0 ? 1.22 : 1) * dt; p.y += p.vy * dt;
        if (p.trick && (p.tt += dt) >= .36) { add(...TRICKS[p.trick]); p.trick = null; tricksDone++; api.sfx('good'); }
      }
      let floor = 0;
      for (const t of things) {
        const inside = p.x + HALF > t.x && p.x - HALF < t.x + t.w;
        if (t.type === 'rail') {
          if (inside && before >= t.h - 1 && p.y <= t.h && p.vy <= 0) {
            floor = t.h;
            if (p.grind !== t && p.bail <= 0) { if (p.trick) { crash('Aterrizaste a medio truco'); continue; } p.grind = t; grinds++; add('50-50', 60); }
          }
          continue;
        }
        if (inside && p.y < t.h - 5) crash('¡Golpe!');
        if (!t.done && p.x - HALF > t.x + t.w) { t.done = true; if (p.bail <= 0 && p.y > 0 && p.y < t.h + 16) { api.float('¡Justo!', PX, GROUND - p.y - 60, '#2ef2ff', 14); chain += 30; chainT = 1.8; } }
      }
      if (p.grind && (p.x - HALF > p.grind.x + p.grind.w || p.y > p.grind.h + 1)) { p.grind = null; p.ground = false; }
      if (p.y <= floor && p.vy <= 0) {
        if (!p.ground) {
          p.land = .14;
          if (p.trick) crash('Aterrizaste a medio truco');
        }
        p.y = floor; p.vy = 0; p.ground = true;
      } else if (p.y > floor) p.ground = false;
      if (p.grind) {
        chain += 140 * dt; chainT = 1.8; gap = Math.min(360, gap + 14 * dt);
        for (let i = 0; i < 2; i++) sparks.push({ x: p.x - 10, y: p.y, vx: rand(-90, 20), vy: rand(30, 130), t: 0 });
      }
      if (chain && p.ground && !p.grind && p.bail <= 0 && (chainT -= dt) <= 0) bank();
      for (const l of lasers) {
        if (!l.state && p.x > l.x) { l.state = 1; l.t = 0; }
        if (l.state === 1) { if (Math.floor(l.t / .3) !== Math.floor((l.t + dt) / .3)) api.sfx('warn'); if ((l.t += dt) > .95) { l.state = 2; l.t = 0; api.sfx('shot'); } }
        if (l.state === 2) {
          l.t += dt;
          const top = p.y + (p.crouch ? 38 : 48), y = l.high ? 43 : 8;
          if (l.t < .22 && p.y < y && top > y) crash('¡Láser!');
          if (l.t > .3) { l.state = 3; if (p.bail <= 0) { chain += 60; mult = Math.min(8, mult + .5); chainT = 1.8; api.float('Esquivado', PX, GROUND - p.y - 66, '#2ef2ff', 15); } }
        }
      }
      sparks.forEach(s => { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy -= 400 * dt; });
      while (sparks[0]?.t > .35) sparks.shift();
      if (p.x > LENGTH && !finish) { bank(); finish = .01; api.sfx('great'); }
      if (finish && (finish += dt) > 1.1) api.end(true, '¡Escapaste!', `${points} puntos, combo máximo ×${best.toFixed(1)} y ${crashes === 1 ? 'una caída' : crashes + ' caídas'}. ${crashes ? '¿Lo repites sin caerte?' : 'Carrera limpia.'}`);
      if (gap < 26 && !finish) api.end(false, 'Te alcanzó el dron', `Recorriste el ${Math.round(p.x / LENGTH * 100)} % del camino con ${points} puntos. Los combos te alejan de él: arriesga un poco más.`);
      coach();
    }
    function coach() {
      const warn = lasers.find(l => l.state === 1), nextRail = things.find(t => t.type === 'rail' && t.x > p.x && t.x - p.x < 420);
      api.hint(warn ? (warn.high ? 'Láser alto: mantén abajo para agacharte.' : 'Láser bajo: ¡salta!')
        : p.grind ? 'Grind: suma puntos y te aleja del dron. Salta antes de que se acabe para seguir el combo.'
        : nextRail && grinds < 2 ? 'Baranda a la vista: salta y cae encima para deslizarte.'
        : p.x < 1000 ? 'Salta el cono. Si mantienes pulsado, saltas más alto.'
        : !tricksDone ? 'Ahora un truco: salta y, en el aire, pulsa una flecha o desliza el dedo.'
        : chain ? 'Tienes puntos en riesgo. Son tuyos cuando rueda el combo hasta el final; si te caes, se pierden.'
        : gap < 130 ? '¡El dron está encima! Encadena trucos para alejarte.' : 'Varía los trucos: repetir el mismo vale menos.');
    }

    function drone(g, x, y) {
      const bob = Math.round(Math.sin(api.time * 5) * 3); y += bob;
      g.fillStyle = '#1a1030'; g.fillRect(x - 17, y - 8, 34, 16); g.fillStyle = '#e8304f'; g.fillRect(x - 16, y - 7, 32, 14); g.fillStyle = '#ff6b7f'; g.fillRect(x - 16, y - 7, 32, 3);
      g.fillStyle = '#ffd23f'; g.fillRect(x - 16, y + 3, 32, 2); g.fillStyle = '#1a1030'; g.fillRect(x + 4, y - 4, 10, 7); g.fillStyle = api.time % .4 < .2 ? '#fff' : '#2ef2ff'; g.fillRect(x + 8, y - 2, 4, 3);
      const w = api.time % .1 < .05 ? 9 : 4; g.fillStyle = '#c9d3ff'; for (const k of [-13, 13]) { g.fillRect(x + k - w, y - 13, w * 2, 2); g.fillRect(x + k - 1, y - 12, 2, 5); }
      g.fillStyle = 'rgba(255,60,90,.16)'; g.beginPath(); g.moveTo(x, y + 8); g.lineTo(x + 40, GROUND); g.lineTo(x - 14, GROUND); g.fill();
    }

    update(0);
    return {
      press(id) {
        if (id === 'jump') jump();
        else if (id === 'up') { if (p.ground || p.coyote > 0) jump(); else doTrick('up'); } else if (id === 'right' && !p.ground) doTrick(last === 'Kickflip' && api.held.right && api.tall ? 'left' : 'right');
        else if (id !== 'right') doTrick(id);
      },
      // Con el dedo o el ratón: tocar salta, deslizar en el aire hace el truco
      down(q) { gesture = { x: q.x, y: q.y, t: api.time, held: false, used: false }; if (!p.ground && p.coyote <= 0) return; gesture.wait = true; },
      move(q, pressed) {
        if (!pressed || !gesture || gesture.used) return;
        const dx = q.x - gesture.x, dy = q.y - gesture.y;
        if (Math.hypot(dx, dy) < 22) return;
        if (gesture.wait && dy > Math.abs(dx)) { gesture.wait = false; gesture.crouch = true; gesture.used = true; return; }
        if (!p.ground) { doTrick(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'); gesture.used = true; }
      },
      up() { if (gesture?.wait) jump(); gesture = null; },
      update(dt) {
        if (gesture?.wait && api.time - gesture.t > .07) { gesture.wait = false; gesture.held = true; jump(); }
        update(dt);
      },
      draw(g) {
        const { ng, 'ng-ciudad': city, 'ng-cielo': sky } = api.img, W = api.W;
        g.fillStyle = '#120a2e'; g.fillRect(0, 0, W, api.H);
        g.drawImage(sky, 0, 0, 640, 360, W / 2 - (GROUND + 80) * .89, 0, (GROUND + 80) * 1.78, GROUND + 80);
        g.save(); if (shake) g.translate(Math.round(Math.sin(api.time * 80) * shake * 14), 0);
        for (const [y, h, k, base] of [[0, 200, .12, 30], [200, 230, .28, 12], [430, 120, .55, 0]]) {
          const off = Math.floor(p.x * k) % 640;
          for (let x = -off; x < W; x += 640) g.drawImage(city, 0, y, 640, h, x, GROUND - h - base + (y === 430 ? 2 : 0), 640, h);
        }
        for (let i = Math.floor((p.x * .8 - PX) / 470); i < (p.x * .8 + W) / 470; i++) { const s = [[223, 48, 31], [272, 54, 29], [327, 61, 30], [389, 44, 33]][((i % 4) + 4) % 4], x = Math.round(i * 470 - p.x * .8 + PX + 180); g.fillStyle = '#241645'; g.fillRect(x + s[1] / 2 - 2, GROUND - 90, 4, 90); g.drawImage(ng, s[0], 54, s[1], s[2], x, GROUND - 116, s[1], s[2]); }
        for (let x = -(Math.floor(p.x) % 64) - 64; x < W; x += 64) g.drawImage(city, 0, 550, 64, 80, x, GROUND, 64, 80);
        for (const t of things) {
          const x = Math.round(sx(t.x));
          if (x > W || x + t.w < 0) continue;
          if (t.type === 'rail') { for (let i = 0; i < t.w; i += 32) g.drawImage(ng, 87, 54, 32, 26, x + i, GROUND - 26, 32, 26); g.fillStyle = '#2ef2ff'; g.fillRect(x, GROUND - 27, t.w, 2); } else { const s = TYPES[t.type]; g.drawImage(ng, s[0], 54, s[2], s[3], x, GROUND - t.h, t.w, t.h); }
        }
        const fx = Math.round(sx(LENGTH));
        if (fx < W + 80) { g.fillStyle = '#241645'; g.fillRect(fx, GROUND - 110, 8, 110); g.fillRect(fx + 92, GROUND - 110, 8, 110); g.fillStyle = '#0d0722'; g.fillRect(fx + 8, GROUND - 90, 84, 90); g.fillStyle = '#2ef2ff'; g.fillRect(fx - 6, GROUND - 126, 112, 26); api.text(g, 'METRO', fx + 50, GROUND - 112, 20, '#120a2e', { ...FONT, line: 0 }); }
        const dx = PX - gap * (api.tall ? .34 : .5) - 12, dy = GROUND - 78;
        for (const l of lasers) {
          const y = GROUND - (l.high ? 43 : 8);
          if (l.state === 1) { g.fillStyle = l.t % .2 < .1 ? '#ff4d6d' : '#ffd23f'; for (let x = Math.max(0, dx); x < W; x += 14) g.fillRect(x, y, 7, 2); api.text(g, l.high ? '▼ Agáchate' : '▲ Salta', PX + 6, GROUND - 100, 18, '#ffd23f', FONT); }
          if (l.state === 2) { g.fillStyle = '#ff4d6d'; g.fillRect(0, y - 4, W, 8); g.fillStyle = '#fff'; g.fillRect(0, y - 1, W, 3); }
        }
        drone(g, Math.round(dx), dy);
        // Estela y chispas
        if (mult >= 4 && p.bail <= 0) for (let i = 1; i < 7; i++) { g.globalAlpha = .4 - i * .055; g.fillStyle = i % 2 ? '#ff2e88' : '#2ef2ff'; g.fillRect(PX - i * 12, GROUND - p.y - 36, 9, 22); }
        g.globalAlpha = 1;
        for (const s of sparks) { g.fillStyle = s.t < .15 ? '#fff' : '#ffd23f'; g.fillRect(sx(s.x), GROUND - s.y, 2, 2); }
        const y = Math.round(GROUND - p.y);
        let f;
        if (p.bail > 0) f = 13 + Math.min(2, Math.floor((.95 - p.bail) / .32)); else if (p.grind) f = 9 + (Math.floor(p.ride * 6) % 2); else if (!p.ground) f = p.trick ? 7 + (p.tt > .18 ? 1 : 0) : p.vy > 0 ? 5 : 6; else if (p.crouch) f = 4; else if (p.land > 0) f = 11; else f = Math.floor(p.ride * 6) % 4;
        if (!(p.safe > 0 && api.time % .16 < .07)) {
          g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(PX - 14, GROUND - 1, 28, 3);
          g.save(); g.translate(PX, y - 4);
          if (p.trick) { const k = p.tt / .36; g.translate(0, -2); if (p.trick === 'down' || p.trick === 'up') g.scale(Math.cos(k * Math.PI * 2) || .1, 1); const s = Math.cos(k * Math.PI * (p.trick === 'down' ? 0 : 2)); g.scale(1, s || .1); g.drawImage(ng, s > 0 ? 161 : 192, 54, 30, 8, -15, -4, 30, 8); } else { if (p.bail > 0) { g.translate((.95 - p.bail) * 60, 0); g.rotate((.95 - p.bail) * 6); } g.drawImage(ng, 161, 54, 30, 8, -15, -4, 30, 8); }
          g.restore();
          g.drawImage(ng, f * 40, 0, 40, 54, PX - 20, y - 54 - (p.bail > 0 ? 0 : 6) - (p.trick ? 4 : 0), 40, 54);
        }
        g.restore();
        api.drawFloats(g, FONT);
        // Marcador
        api.text(g, String(points).padStart(5, '0'), W - 10, 20, 24, '#fff', { ...FONT, align: 'right' });
        if (chain) { api.text(g, `${Math.round(chain)} ×${mult.toFixed(1)}`, W / 2, 50, 24, '#ffd23f', FONT); g.fillStyle = '#120a2e'; g.fillRect(W / 2 - 41, 66, 82, 6); g.fillStyle = '#ff2e88'; g.fillRect(W / 2 - 40, 67, 80 * clamp(chainT / 1.8), 4); }
        api.text(g, 'Dron', 10, 18, 15, gap < 130 ? '#ff4d6d' : '#cbb8ff', { ...FONT, align: 'left' });
        g.fillStyle = '#120a2e'; g.fillRect(48, 12, 84, 12); g.fillStyle = gap < 130 ? '#ff4d6d' : '#2ef2ff'; g.fillRect(50, 14, 80 * clamp((gap - 26) / 334), 8);
        g.fillStyle = '#120a2e'; g.fillRect(10, api.H - 12, W - 20, 5); g.fillStyle = '#ff2e88'; g.fillRect(10, api.H - 12, (W - 20) * clamp(p.x / LENGTH), 5);
      },
      debug: () => ({ p, gap, things, lasers, points, chain, mult, crashes, tricksDone, LENGTH }),
    };
  },
});
