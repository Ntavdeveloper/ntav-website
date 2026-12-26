/* Minidemo de VOLLY: un partido corto con un joystick y un botón que cambia según la jugada.
   Medidas, trayectorias y calidad del golpe siguen a las del juego (game_config.gd, shot_solver.gd). */
NTAVDemo.define('volly', {
  name: 'VOLLY',
  goal: 'Gana el primero que llega a 3 puntos.',
  intro: 'Muévete y usa un solo botón: saca, recibe, coloca y remata antes de que el balón toque tu suelo.',
  outro: 'En el juego completo hay 39 personajes, carrera, torneos, dobles y seis planetas.',
  keys: 'Teclado: flechas para moverte y espacio para la jugada.',
  touch: 'Usa los botones de debajo: te mueves con las flechas y juegas con el botón grande.',
  wide: [960, 540], tall: [720, 660],
  keymap: { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'act', ArrowUp: 'act', Enter: 'act' },
  buttons: () => [
    { id: 'left', label: '◀', name: 'Izquierda', touch: true },
    { id: 'right', label: '▶', name: 'Derecha', touch: true },
    { id: 'act', label: 'SACAR', big: true, touch: true },
  ],

  start(api) {
    const { clamp, rand } = api;
    const FLOOR = 820, NET = 360, NET_TOP = 650, R = 13, GRAV = 950, GOAL = 3;
    const P_SPEED = 330, P_GRAV = 1900, JUMP = 800;
    const INK = '#050f29';
    const LABEL = { serve: 'SACAR', receive: 'RECIBIR', set: 'COLOCAR', jump: 'SALTAR', spike: 'REMATAR', block: 'BLOQUEAR', none: '…' };

    const player = (side, look) => ({
      side, f: side ? -1 : 1, x: side ? 530 : 190, y: FLOOR, vx: 0, vy: 0, ground: true, buffer: 0, cool: 0,
      anim: 'idle', at: 0, run: 0, energy: 0, blocking: false, mood: '', ...look,
    });
    const me = player(0, { skin: '#f5ccA8', hair: '#1a141f', jersey: '#1e46a0', shorts: '#f5c801', num: 7, range: 1.25 });
    const cpu = player(1, { skin: '#8d5a3a', hair: '#f3f0e6', jersey: '#d8283a', shorts: '#f5f5fa', num: 10, range: 1 });
    const both = [me, cpu];
    const ball = { x: 0, y: 0, vx: 0, vy: 0, held: true, spin: 0, trail: [], fire: 0 };
    const score = [0, 0];
    let state, server = 0, toss = false, last = -1, touches = 0, hits = 0, wait = 0, taught = 0, shake = 0;
    const dust = [];

    const reach = p => ({ x: p.x + p.f * 6, y: p.y - 46 });
    const top = p => ({ x: p.x + p.f * 10, y: p.y - 112 });
    const hand = p => ({ x: p.x + p.f * 12, y: p.y - 62 });
    const servePoint = p => ({ x: p.x + p.f * 12, y: p.y - 106 });
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const quality = (d, r) => clamp(1 - Math.pow(clamp(d / r), 1.6));
    const mine = side => (side ? ball.x >= NET - 4 : ball.x <= NET + 4);
    const touchesOf = side => (last === side ? touches : 0);
    const timeTo = y => {
      const disc = ball.vy * ball.vy - 2 * GRAV * (ball.y - y);
      return disc < 0 ? -1 : (-ball.vy + Math.sqrt(disc)) / GRAV;
    };

    /* ---- Trayectorias ---- */
    const arc = (tx, t) => ({ vx: (tx - ball.x) / t, vy: (FLOOR - R - ball.y - .5 * GRAV * t * t) / t });
    function clears(v) {
      const dir = Math.sign(v.vx);
      if (!dir || (NET - ball.x) * dir <= 0) return false;
      for (let i = -1; i <= 1; i += .25) {
        const t = (NET + i * dir * 21 - ball.x) / v.vx;
        if (t < 0) continue;
        if (ball.y + v.vy * t + .5 * GRAV * t * t > NET_TOP - R - 4) return false;
      }
      return true;
    }
    function over(tx, t0, t1) {
      for (let t = Math.max(t0, .2); t <= t1; t += .04) { const v = arc(tx, t); if (clears(v)) return v; }
      return arc(tx, t1);
    }
    function send(v) {
      const s = Math.min(1, 1400 / Math.hypot(v.vx, v.vy));
      ball.held = false; ball.vx = v.vx * s; ball.vy = v.vy * s; ball.trail.length = 0;
    }

    /* ---- Golpes ---- */
    function say(p, word, q, color) {
      const grade = q > .85 ? 'PERFECTA' : q > .55 ? 'BUENA' : 'FORZADA';
      api.float(word, p.x, p.y - 150, color, 26, .9);
      if (!p.side) api.float(grade, p.x, p.y - 124, '#fff', 17, .9);
    }
    function touch(p, q) {
      touches = last === p.side ? touches + 1 : 1;
      last = p.side; hits++; p.buffer = 0; p.cool = .3;
      p.energy = clamp(p.energy + .1 + q * .16);
      if (touches > 3) { point(1 - p.side); return false; }
      return true;
    }
    const act = (p, name) => { p.anim = name; p.at = 0; };
    function serve(p, d) {
      state = 'rally'; toss = false; last = -1;
      const q = quality(d, 78);
      touch(p, q);
      const e = 1 - q, tx = NET + p.f * (240 + rand(-60, 60)) + rand(-1, 1) * e * 150;
      send(over(tx, Math.abs(tx - ball.x) / (560 * (p.side ? .85 : 1)), 2.2));
      act(p, 'serve'); say(p, 'SAQUE', q, '#ffe066'); api.sfx('hit');
    }
    function receive(p, d, forward) {
      const second = touchesOf(p.side) === 1, pass = touchesOf(p.side) >= 2 || forward;
      const speed = clamp(1 - (Math.hypot(ball.vx, ball.vy) - 500) / 800, .45, 1);
      const q = quality(d, 78 * p.range) * speed;
      if (!touch(p, q)) return;
      const e = 1 - q;
      if (pass) {
        send(over(NET + p.f * rand(150, 270) + rand(-1, 1) * e * 160, 1.2, 2));
        act(p, 'bump'); say(p, 'PASE', q, '#8cd9ff');
      } else if (second) {
        send(arc(NET - p.f * Math.max(45, 72 + rand(-1, 1) * e * 80), 1.7));
        act(p, 'set'); say(p, 'COLOCACIÓN', q, '#fff');
      } else {
        const goal = NET - p.f * 85;
        const x = ball.x + clamp(goal - ball.x, -130, 130) + rand(-1, 1) * e * 130;
        send(arc(p.side ? Math.max(x, NET + 45) : Math.min(x, NET - 45), 1.5));
        act(p, 'bump'); say(p, 'RECEPCIÓN', q, '#8cd9ff');
      }
      api.sfx('hit');
    }
    function spike(p, d, aim) {
      const q = quality(d, 60 * p.range);
      const sup = p.energy >= 1;
      if (!touch(p, q)) return;
      const e = sup ? 0 : 1 - q, pow = (p.side ? .8 : 1) * (sup ? 1.35 : 1);
      let v = null;
      for (let k = 210 + aim * 85; k <= 305 && !v; k += 20) {
        const tx = NET + p.f * k, w = arc(tx, Math.abs(tx - ball.x) / (960 * pow));
        if (clears(w)) v = w;
      }
      const tx = NET + p.f * (210 + aim * 85);
      v = v || over(tx, .3, 1.3);
      v.vx += rand(-1, 1) * e * 130;
      send(v);
      ball.fire = sup ? 2 : 1;
      if (sup) p.energy = 0;
      act(p, 'spike'); say(p, sup ? '¡SÚPER!' : '¡REMATE!', q, sup ? '#ffe066' : '#ff9a1a');
      shake = sup ? .3 : .12; api.sfx('smash');
    }
    function block(p) {
      const x = p.x + p.f * 14, y = clamp(ball.y, p.y - 140, p.y - 90);
      if (p.ground || p.cool > 0 || last === p.side || last < 0 || ball.vx * p.f >= 0 || ball.y > NET_TOP - 6) return;
      if (Math.hypot(ball.x - x, ball.y - y) > 22 + R + 6) return;
      last = p.side; touches = 0; hits++; p.cool = .3;
      ball.x = NET + p.f * 19;
      send({ vx: p.f * rand(190, 330), vy: rand(150, 300) });
      p.energy = clamp(p.energy + .2);
      say(p, '¡BLOQUEO!', 1, '#f5c801'); api.sfx('smash');
    }

    /* Qué hace el botón ahora mismo */
    const canBlock = p => p.ground && NET - p.x * 1 <= 70 && last === 1 && hits > 1 && !mine(p.side);
    function context(p) {
      if (state === 'serve') return server === p.side ? 'serve' : 'receive';
      if (state !== 'rally') return 'none';
      if (!p.ground) return p.blocking ? 'block' : 'spike';
      if (canBlock(p)) return 'block';
      if (!touchesOf(p.side)) return 'receive';
      if (mine(p.side) && dist(ball, reach(p)) <= 78 * p.range * 1.3) return touchesOf(p.side) === 1 ? 'set' : 'receive';
      return 'jump';
    }
    function jump(p, blocking) {
      if (!p.ground) return;
      p.vy = -JUMP; p.ground = false; p.blocking = blocking; act(p, 'jump'); api.sfx('jump');
    }
    function tryAction(p, aim) {
      if (p.cool > 0) return;
      if (state === 'serve') {
        if (server !== p.side) return;
        if (ball.held) { ball.held = false; toss = true; ball.vx = 0; ball.vy = -620; p.buffer = 0; act(p, 'serve'); api.sfx('tap'); return; }
        const d = dist(ball, servePoint(p));
        p.buffer = 0;
        if (ball.vy > -250 && d <= 78) serve(p, d);
        return;
      }
      if (state !== 'rally' || !mine(p.side)) return;
      const low = dist(ball, reach(p)), r = 78 * p.range;
      if (p.ground) {
        if (low <= r) receive(p, low, aim > .5 && touchesOf(p.side) > 0);
        else if (touchesOf(p.side)) { jump(p); p.buffer = 0; }
      } else {
        const d = dist(ball, top(p));
        if (d <= 60 * p.range) spike(p, d, clamp(aim, -1, 1));
        else if (low <= r * .8) receive(p, low, false);
      }
    }

    /* ---- Marcador ---- */
    function newServe() {
      state = 'serve'; toss = false; last = -1; touches = hits = 0; wait = 0;
      both.forEach(p => { p.x = p.side === server ? (p.side ? 692 : 28) : (p.side ? 530 : 190); p.y = FLOOR; p.vx = p.vy = 0; p.ground = true; p.mood = ''; p.blocking = false; act(p, 'idle'); });
      ball.held = true; ball.fire = 0;
    }
    function point(side) {
      if (state !== 'rally') return;
      state = 'point'; wait = 0; score[side]++; server = side;
      both.forEach(p => { p.mood = p.side === side ? 'cheer' : 'sad'; p.at = 0; });
      api.sfx(side ? 'bad' : 'great');
      api.float(side ? 'Punto rival' : '¡PUNTO!', NET, 520, side ? '#fff' : '#f5c801', 44, 1.3);
    }

    /* ---- Rival: predice la caída, a veces se equivoca ---- */
    const ai = { react: 0, err: 0, seen: -1, plan: '', aim: 0, prev: 1e9 };
    function think(dt) {
      const p = cpu;
      const go = x => (Math.abs(x - p.x) < 5 ? 0 : clamp((x - p.x) / 40, -1, 1));
      if (state === 'serve') {
        if (server !== 1) return go(530);
        wait += dt;
        if (ball.held) { if (wait > 1) { p.buffer = .1; wait = 0; } } else if (ball.vy > 0 && dist(ball, servePoint(p)) < 26) p.buffer = .1;
        return 0;
      }
      if (state !== 'rally') return 0;
      const land = ball.x + ball.vx * Math.max(0, timeTo(FLOOR - R));
      if (!mine(1) && land < NET) return go(530);
      if (hits !== ai.seen) {
        ai.seen = hits; ai.prev = 1e9;
        ai.react = last === 0 ? .26 : .08;
        // Los saques los lee casi siempre; un buen remate cruzado lo sorprende más
        const hard = last !== 0 ? 0 : hits === 1 ? .12 : Math.hypot(ball.vx, ball.vy) > 800 ? .55 : .15;
        ai.err = Math.random() < hard ? (Math.random() < .5 ? -1 : 1) * rand(80, 140) : rand(-24, 24);
        ai.plan = touchesOf(1) === 1 ? (Math.random() < .5 ? 'set' : 'spike') : touchesOf(1) === 2 ? 'spike' : 'receive';
        ai.aim = rand(-1, 1);
      }
      if ((ai.react -= dt) > 0) return 0;
      if (ai.plan === 'spike') {
        const h = 130, y = FLOOR - 112 - h, t = timeTo(y);
        if (p.ground) {
          if (t < 0) ai.plan = 'receive';
          else {
            const tx = ball.x + ball.vx * t;
            if (t <= (JUMP - Math.sqrt(JUMP * JUMP - 2 * P_GRAV * h)) / P_GRAV + .02 && Math.abs(tx - p.x) < 60) jump(p);
            return go(tx + 10 + ai.err * .5);
          }
        } else {
          const d = dist(ball, top(p));
          if (d < 60 && (d < 32 || d > ai.prev)) p.buffer = .05;
          ai.prev = d;
          return 0;
        }
      }
      const t = timeTo(p.y - 46), tx = t >= 0 ? ball.x + ball.vx * t : land, d = dist(ball, reach(p));
      if (d < 78 && (d < 42 || d > ai.prev)) { p.buffer = .05; ai.aim = ai.plan === 'set' || !touchesOf(1) ? 0 : 1; }
      ai.prev = d;
      return go(tx + 6 + ai.err);
    }

    function stepPlayer(p, dt, mx) {
      const locked = state === 'point' || (state === 'serve' && server === p.side);
      const goal = locked ? 0 : mx * P_SPEED, acc = (p.ground ? 3200 : 1300) * dt;
      p.vx += clamp(goal - p.vx, -acc, acc);
      p.x += p.vx * dt;
      if (state !== 'serve' || server !== p.side) p.x = p.side ? clamp(p.x, NET + 22, 704) : clamp(p.x, 16, NET - 22);
      if (!p.ground) {
        p.vy += P_GRAV * dt; p.y += p.vy * dt;
        if (p.y >= FLOOR) { p.y = FLOOR; p.vy = 0; p.ground = true; p.blocking = false; act(p, 'idle'); for (let i = 0; i < 5; i++) dust.push({ x: p.x + rand(-14, 14), y: FLOOR, vx: rand(-60, 60), t: 0 }); }
      }
      p.at += dt; p.cool -= dt; p.run += Math.abs(p.vx) > 20 ? dt * 14 : 0;
      if (p.anim !== 'idle' && p.anim !== 'jump' && p.at > .3) act(p, p.ground ? 'idle' : 'jump');
      if (p.buffer > 0) { p.buffer -= dt; tryAction(p, p.side ? ai.aim : (api.held.right ? 1 : 0) - (api.held.left ? 1 : 0)); }
      if (p.blocking && state === 'rally') block(p);
    }

    function stepBall(dt) {
      if (ball.held) { Object.assign(ball, hand(both[server])); return; }
      for (let i = 0; i < 3; i++) {
        const h = dt / 3;
        ball.vy += GRAV * h; ball.x += ball.vx * h; ball.y += ball.vy * h;
        const cx = clamp(ball.x, NET - 4, NET + 4), cy = clamp(ball.y, NET_TOP, FLOOR), dx = ball.x - cx, dy = ball.y - cy, d = Math.hypot(dx, dy);
        if (d < R) {
          const nx = d ? dx / d : -Math.sign(ball.vx) || 1, ny = d ? dy / d : 0, vn = ball.vx * nx + ball.vy * ny;
          ball.x = cx + nx * R; ball.y = cy + ny * R;
          if (vn < 0) { ball.vx = (ball.vx - 1.3 * vn * nx) * .85; ball.vy = (ball.vy - 1.3 * vn * ny) * .85; }
          if (ny < -.7) ball.vx += Math.sign(ball.x - NET || ball.vx || 1) * 40;
        }
        if (ball.y + R >= FLOOR && ball.vy > 0) {
          ball.y = FLOOR - R; ball.vy *= -.45; ball.vx *= .7; ball.fire = 0;
          if (state === 'rally') point(ball.x < 40 || ball.x > 680 ? 1 - last : ball.x < NET ? 1 : 0);
        }
      }
      if (state === 'rally' && (ball.x < -60 || ball.x > 780)) point(1 - last);
      if (toss && ball.vy > 0 && ball.y > hand(both[server]).y + 30) { ball.held = true; toss = false; wait = 0; }
      ball.spin += ball.vx * dt / R;
      ball.trail.unshift({ x: ball.x, y: ball.y });
      ball.trail.length = Math.min(ball.trail.length, 12);
    }

    function coach() {
      const c = context(me);
      const word = c === 'spike' && me.energy >= 1 ? '¡SÚPER!' : LABEL[c];
      api.button('act', { label: word });
      if (state === 'serve' && server === 0) api.hint(ball.held ? 'Te toca sacar. Pulsa el botón para lanzar el balón.' : 'Pulsa otra vez cuando el balón baje a tu mano.');
      else if (state === 'serve') api.hint('Saca el rival. Prepárate en el centro de tu campo.');
      else if (state === 'rally' && touchesOf(0) === 0 && (ball.vx < 0 || mine(0))) api.hint('Ponte sobre la marca amarilla y pulsa RECIBIR cuando llegue el balón.');
      else if (state === 'rally' && touchesOf(0) === 1) api.hint('Bien. Ahora colócala: ponte debajo y pulsa otra vez.');
      else if (state === 'rally' && touchesOf(0) === 2) api.hint(me.ground ? 'Está alta: pulsa para saltar cuando empiece a bajar.' : '¡Ahora! Pulsa para rematar.');
      else if (state === 'rally' && taught < 1 && last === 0) api.hint('Va para su campo. Vuelve al centro, o pégate a la red para bloquear.');
      if (me.energy >= 1 && state === 'rally' && touchesOf(0)) api.hint('¡Energía llena! Tu próximo remate es un SÚPER.');
    }

    /* ---- Dibujo ---- */
    const backdrop = document.createElement('canvas');
    const VX = (720 - api.W) / 2, VY = FLOOR + 62 - api.H;
    (function paintBackdrop() {
      backdrop.width = api.W * 2; backdrop.height = api.H * 2;
      const g = backdrop.getContext('2d'); g.scale(2, 2); g.translate(-VX, -VY);
      const box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
      const poly = (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.fill(); };
      const circle = (c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
      const sky = g.createLinearGradient(0, VY, 0, 640); sky.addColorStop(0, '#6cb1ff'); sky.addColorStop(1, '#bfe0ff');
      g.fillStyle = sky; g.fillRect(VX, VY, api.W, 700);
      circle('rgba(255,250,200,.35)', 560, 330, 62); circle('#fff7cf', 560, 330, 38);
      for (const [x, y, s] of [[250, 330, 1], [30, 390, .8], [680, 400, 1.1]]) for (const [a, b, r] of [[0, 0, 26], [30, -10, 32], [62, 0, 24]]) circle('#fff', x + a * s, y + b * s, r * s);
      poly('#3a7a58', [[VX, 520], [40, 455], [170, 515], [250, 508], [400, 540], [470, 430], [590, 500], [VX + api.W, 470], [VX + api.W, 660], [VX, 660]]);
      for (let i = 0; i < 5; i++) { box('#6e6a5c', 40 + i * 20, 632 - (i + 1) * 30, 200 - i * 40, 30); box('#5f9a4a', 40 + i * 20, 632 - (i + 1) * 30, 200 - i * 40, 4); }
      box('#2c211c', 124, 460, 32, 22);
      box('#7a8078', 555, 470, 110, 14);
      box('#9bd4f5', 565, 484, 90, 160); for (let i = 0; i < 6; i++) box('rgba(255,255,255,.5)', 572 + i * 14, 484, 4, 160);
      box('#2f7f93', VX, 632, api.W, 46); box('#a7d8ef', VX, 640, api.W, 3);
      for (const x of [-40, 6, 262, 700, 770]) { box('#5b4030', x - 5, 620, 10, 70); circle('#27633f', x, 602, 38); circle('#347a4e', x + 12, 590, 26); }
      box('#1d4d36', VX, 678, api.W, 44); box('#7ee08a', VX, 678, api.W, 3);
      api.text(g, 'TEMPLO DE LA SELVA', 170, 702, 21, '#b9d8c4', { line: 0, weight: 700 }); api.text(g, 'ONE MORE RALLY', 552, 702, 21, '#b9d8c4', { line: 0, weight: 700 });
      const grass = g.createLinearGradient(0, 720, 0, 890); grass.addColorStop(0, '#2f7a45'); grass.addColorStop(1, '#25653a');
      g.fillStyle = grass; g.fillRect(VX, 722, api.W, 200);
      poly('#b9713f', [[62, 768], [658, 768], [690, 838], [30, 838]]); box('#d79a63', 30, 838, 660, 12); box('#8d5128', 30, 848, 660, 6);
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(62, 768); g.lineTo(658, 768); g.lineTo(690, 838); g.lineTo(30, 838); g.closePath();
      g.moveTo(262, 768); g.lineTo(250, 838); g.moveTo(458, 768); g.lineTo(470, 838); g.stroke();
    })();

    function limb(g, pts, color, w) {
      g.lineCap = g.lineJoin = 'round';
      for (const [c, k] of [[INK, w + 3], [color, w]]) { g.strokeStyle = c; g.lineWidth = k; g.beginPath(); pts.forEach(p => g.lineTo(p[0], p[1])); g.stroke(); }
    }
    function drawPlayer(g, p) {
      const f = p.f, t = api.time, moving = p.ground && Math.abs(p.vx) > 20;
      g.save();
      g.translate(p.x, FLOOR + 4); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(0, 0, 28 * clamp(1 - (FLOOR - p.y) / 400, .5, 1), 7, 0, 0, 7); g.fill();
      let bob = 0, rot = p.ground ? p.vx / P_SPEED * .12 : 0;
      if (p.mood === 'cheer') bob = -Math.abs(Math.sin(p.at * 9)) * 18;
      else if (p.mood === 'sad') { rot = f * .2; bob = 4; }
      else if (p.anim === 'bump') { bob = 8 * clamp(1 - p.at / .3); rot = f * .12; } else if (p.anim === 'spike') rot = p.at < .07 ? -f * .22 : f * .2 * clamp(1 - (p.at - .07) / .25);
      else if (moving) bob = -Math.abs(Math.sin(p.run)) * 3.5;
      g.translate(0, p.y - FLOOR - 4 + bob); g.rotate(rot);
      const hip = -40, sh = -76 + (p.anim === 'idle' ? Math.sin(t * 3 + p.side) * 1.2 : 0), swing = moving ? Math.sin(p.run) : 0, tuck = p.ground ? 0 : 1;
      for (const s of [-1, 1]) {
        const st = swing * -11 * s, knee = [s * 7 + f * (6 + tuck * 10) + st * .6, hip + 20 - tuck * 6], foot = [s * 7 + st - f * tuck * 4, -4 - tuck * 14];
        limb(g, [[s * 7, hip], knee, foot], p.skin, 9);
        g.fillStyle = '#f2f2f7'; g.beginPath(); g.arc(...knee, 4.5, 0, 7); g.fill();
        g.fillStyle = INK; g.fillRect(foot[0] - 8 + (f > 0 ? 0 : -4), foot[1] - 7, 20, 11); g.fillStyle = '#f7f7ff'; g.fillRect(foot[0] - 6.5 + (f > 0 ? 0 : -4), foot[1] - 5.5, 17, 8);
      }
      g.lineWidth = 3; g.strokeStyle = INK;
      const poly = (pts, c) => { g.beginPath(); pts.forEach(q => g.lineTo(...q)); g.closePath(); g.stroke(); g.fillStyle = c; g.fill(); };
      poly([[-15, hip - 8], [15, hip - 8], [17, hip + 8], [1, hip + 10], [-17, hip + 8]], p.shorts);
      poly([[-17, sh], [17, sh], [15, hip - 6], [-15, hip - 6]], p.jersey);
      g.fillStyle = p.shorts; g.beginPath(); [[-f * 17, sh], [-f * 11, sh], [-f * 9, hip - 6], [-f * 15, hip - 6]].forEach(q => g.lineTo(...q)); g.fill();
      api.text(g, String(p.num), f * 2, hip - 20, 17, p.shorts, { line: 0, weight: 900 });
      // Brazos: [codo y mano de delante, codo y mano de atrás]
      let a = [[16 + swing * 4, sh + 16], [22 + swing * 10, sh + 28], [-6 - swing * 4, sh + 16], [4 - swing * 10, sh + 28]];
      if (p.mood === 'cheer') a = [[18, sh - 18], [16, sh - 42], [-16, sh - 18], [-14, sh - 42]];
      else if (p.mood === 'sad') a = [[12, sh + 20], [10, sh + 40], [-10, sh + 20], [-8, sh + 40]];
      else if (p.anim === 'bump') a = [[22, sh + 18], [34, sh + 30], [14, sh + 20], [32, sh + 32]];
      else if (p.anim === 'set') a = [[20, sh - 14], [15, -110], [2, sh - 16], [6, -110]];
      else if (p.anim === 'serve') a = [[18, sh - 18], [22, sh - 38], [6, sh + 12], [16, sh + 18]];
      else if (p.anim === 'spike') { const k = clamp(p.at / .15) * 1.5, hx = 24 * Math.cos(k) + 34 * Math.sin(k), hy = 24 * Math.sin(k) - 34 * Math.cos(k); a = [[10 + hx * .5, sh + hy * .5], [10 + hx, sh + hy], [-6, sh + 16], [4, sh + 26]]; }
      else if (p.blocking) a = [[14, sh - 22], [16, -136], [6, sh - 22], [8, -136]];
      else if (!p.ground) a = [[6, sh - 20], [-2, sh - 40], [-14, sh - 14], [-20, sh - 30]];
      const m = a.map(q => [q[0] * f, q[1]]);
      for (const [s, e, h] of [[[-f * 8, sh + 4], m[2], m[3]], [[f * 10, sh + 4], m[0], m[1]]]) { limb(g, [s, e, h], p.skin, 7.5); limb(g, [s, [s[0] + (e[0] - s[0]) * .45, s[1] + (e[1] - s[1]) * .45]], p.jersey, 10); }
      const hx = f * 2, hy = -84;
      g.fillStyle = INK; g.beginPath(); g.arc(hx, hy, 16.5, 0, 7); g.fill();
      g.fillStyle = p.skin; g.beginPath(); g.arc(hx, hy, 15, 0, 7); g.fill();
      g.lineCap = 'butt';
      for (const [c, w] of [[INK, 9.5], [p.hair, 7]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(hx, hy - 1, 15, Math.PI * .97, Math.PI * 2.03); g.stroke(); }
      g.fillStyle = p.hair; g.beginPath(); g.moveTo(hx - f * 14, hy - 6); g.lineTo(hx + f * 4, hy - 17); g.lineTo(hx + f * 15, hy - 4); g.lineTo(hx + f * 5, hy - 8); g.fill();
      g.strokeStyle = g.fillStyle = INK; g.lineWidth = 2.2;
      if (p.mood) { g.beginPath(); g.arc(hx + f * 6.5, hy + 2, 3.5, p.mood === 'cheer' ? 3.4 : .3, p.mood === 'cheer' ? 6 : 2.8); g.stroke(); } else { g.fillRect(hx + f * 6.5 - 2.5, hy - 4.5, 5, 8); g.fillStyle = '#fff'; g.fillRect(hx + f * 6.5 - 1, hy - 3.5, 2, 2.5); }
      g.restore();
    }

    newServe();
    return {
      press(id) {
        if (id !== 'act') return;
        const c = context(me);
        if (c === 'block') jump(me, true); else me.buffer = c === 'receive' || c === 'set' ? .3 : .16;
      },
      release() {},
      update(real) {
        const dt = real * .86;            // un poco más lento que el juego: aquí se aprende
        shake = Math.max(0, shake - dt);
        stepPlayer(me, dt, (api.held.right ? 1 : 0) - (api.held.left ? 1 : 0));
        stepPlayer(cpu, dt, think(dt));
        stepBall(dt);
        dust.forEach(d => { d.t += dt; d.x += d.vx * dt; });
        while (dust[0]?.t > .4) dust.shift();
        if (state === 'point' && (wait += dt) > 1.4) {
          taught++;
          if (Math.max(...score) >= GOAL) api.end(score[0] > score[1], score[0] > score[1] ? '¡Partido para ti!' : 'Ganó el rival', `${score[0]} a ${score[1]}. ¿Un rally más?`);
          else newServe();
        }
        coach();
      },
      draw(g) {
        g.drawImage(backdrop, 0, 0, api.W, api.H);
        g.save();
        g.translate(-VX + (shake ? Math.sin(api.time * 90) * shake * 14 : 0), -VY);
        // Marca de caída cuando el balón viene a tu campo
        if (state === 'rally') {
          const x = ball.x + ball.vx * Math.max(0, timeTo(FLOOR - R));
          if (x < NET) { g.strokeStyle = '#f5c801'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, FLOOR + 4, 24 + Math.sin(api.time * 10) * 3, 8, 0, 0, 7); g.stroke(); }
        }
        g.fillStyle = 'rgba(255,255,255,.7)';
        for (const d of dust) { g.beginPath(); g.arc(d.x, d.y - d.t * 20, 5 * (1 - d.t / .4), 0, 7); g.fill(); }
        drawPlayer(g, cpu);
        g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 1; g.beginPath();
        for (let y = NET_TOP; y < 780; y += 12) { g.moveTo(NET - 12, y); g.lineTo(NET + 12, y); }
        for (const x of [-12, 0, 12]) { g.moveTo(NET + x, NET_TOP); g.lineTo(NET + x, 780); }
        g.stroke();
        g.fillStyle = '#e8ecf4'; g.fillRect(NET - 4, NET_TOP, 8, FLOOR - NET_TOP); g.fillStyle = '#fff'; g.fillRect(NET - 15, NET_TOP - 3, 30, 7); g.fillStyle = '#5fdc78'; g.fillRect(NET - 9, 780, 18, 40);
        drawPlayer(g, me);
        if (ball.fire && state === 'rally') ball.trail.forEach((p, i) => { g.globalAlpha = .5 * (1 - i / 12); g.fillStyle = ball.fire > 1 ? '#ffe066' : '#ff9a1a'; g.beginPath(); g.arc(p.x, p.y, R * (1.1 - i / 14), 0, 7); g.fill(); });
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(ball.x, FLOOR + 4, R * clamp(1.3 - (FLOOR - ball.y) / 700, .4, 1.3), 4, 0, 0, 7); g.fill();
        g.save(); g.translate(ball.x, ball.y); g.rotate(ball.spin);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
        for (let i = 0; i < 3; i++) { g.rotate(2.094); g.fillStyle = '#f5c801'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, 0, 1.05); g.fill(); g.strokeStyle = '#0a1f4d'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(R * .7, -R * .1, R, 0); g.stroke(); }
        g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke(); g.restore();
        api.drawFloats(g, { weight: 900 });
        g.restore();
        // Marcador y energía
        const c = api.W / 2;
        g.fillStyle = '#0f1f52'; g.fillRect(0, 0, api.W, 58); g.fillStyle = '#f5c801'; g.fillRect(0, 58, api.W, 3);
        api.text(g, 'TÚ', c - 78, 31, 24, '#f5c801', { line: 0, weight: 900, align: 'right' }); api.text(g, 'RIVAL', c + 78, 31, 24, '#fff', { line: 0, weight: 900, align: 'left' });
        for (const [x, n, col] of [[c - 40, score[0], '#f5c801'], [c + 40, score[1], '#fff']]) { g.fillStyle = '#09143a'; g.fillRect(x - 28, 6, 56, 46); g.strokeStyle = col; g.lineWidth = 2; g.strokeRect(x - 28, 6, 56, 46); api.text(g, String(n), x, 31, 36, col, { line: 0, weight: 900 }); }
        g.fillStyle = '#09143a'; g.fillRect(14, 20, 150, 18); g.fillStyle = me.energy >= 1 && api.time % .3 < .15 ? '#fff' : '#ff9a1a'; g.fillRect(16, 22, 146 * me.energy, 14);
        api.text(g, 'SÚPER', 89, 30, 14, '#fff', { weight: 900 });
      },
      debug: () => ({ state, score, server, touches: touchesOf(0), ball, me, cpu, context: context(me), FLOOR, land: ball.x + ball.vx * Math.max(0, timeTo(FLOOR - R)) }),
    };
  },
});
