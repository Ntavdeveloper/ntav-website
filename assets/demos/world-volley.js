/* Minidemo de WORLD VOLLEY: un set corto con las cuatro decisiones del juego.
   Cancha, proyección, jugadores y ventanas de tiempo siguen a court.gd y mini_rally.gd. */
NTAVDemo.define('world-volley', {
  name: 'WORLD VOLLEY',
  goal: 'Gana el primer equipo que llega a 3 puntos.',
  intro: 'Aquí manda el momento: saca, recibe cuando se cierra el anillo, elige quién remata y dónde cae el balón.',
  outro: 'En el juego completo diriges un club entero: fichajes, tácticas, ligas y selecciones.',
  keys: 'Ratón, o teclado: espacio para confirmar y flechas para elegir y apuntar.',
  touch: 'Toca la pantalla o usa el botón. Para rematar, toca el punto donde quieres que caiga.',
  wide: [1280, 720], tall: [720, 740],
  keymap: { Space: 'act', Enter: 'act', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' },
  buttons: () => [{ id: 'act', label: 'SACAR', big: true, touch: true }],

  start(api) {
    const { clamp, lerp, rand, pick } = api;
    const K = api.tall ? .67 : 1, S = 50 * K, OX = api.W / 2, OY = api.tall ? 455 : 430, GOAL = 3, NET_TOP = 2.43;
    const FS = api.tall ? 1.1 : 1;
    const scr = (x, y, z = 0) => ({ x: OX + x * S + y * S * .28, y: OY + y * S * .52 - z * S * .78 });
    const floorAt = q => { const y = (q.y - OY) / (S * .52); return { x: (q.x - OX - y * S * .28) / S, y }; };
    const SKINS = ['#f1c7a3', '#d79f73', '#a86d45', '#7a4a2d'], HAIR = ['#1b1512', '#3b2417', '#6d4524', '#b98a3c'];
    // Puestos: tres delante (rematan y bloquean) y tres detrás
    const SPOT = [[-1.3, -3], [-1.3, 0], [-1.3, 3], [-6.4, -2.6], [-7.1, .2], [-6.4, 2.8]];
    const men = [];
    for (const side of [0, 1]) SPOT.forEach(([x, y], i) => men.push({
      side, i, x: side ? -x : x, y, hx: side ? -x : x, hy: y, tx: side ? -x : x, ty: y, z: 0, vz: 0, walk: 0, pose: '', pt: 0,
      num: [[4, 9, 11, 2, 7, 10], [5, 8, 14, 1, 6, 13]][side][i], skin: SKINS[(i * 3 + side) % 4], hair: HAIR[(i + side * 2) % 4],
      jersey: side ? '#1fa36a' : '#ffd23f', trim: side ? '#fff' : '#24539e', shorts: side ? '#0f4a33' : '#24539e',
    }));
    const us = men.slice(0, 6), them = men.slice(6);
    const ball = { x: 0, y: 0, z: 1, trail: [], hot: 0 };
    let flight = null, phase = '', pt = 0, score = [0, 0], serverSide = 0, needle = 0, ring = null, setQ = 1, choice = 1, aim = { x: 5, y: 0 }, slow = 1, shake = 0, cheer = 0, msg = null, blockers = [], blockAt = 1;
    const habit = { who: [0, 0, 0], zone: [0, 0, 0] };     // el rival aprende lo que repites
    const crowd = Array.from({ length: api.tall ? 150 : 260 }, (_, i) => ({ x: rand(api.W), r: i % 6, c: pick(['#ffd23f', '#ff6b4a', '#4f8dfd', '#e8eef8', '#2fa36b', '#8a4fd6']), s: pick(SKINS), p: rand(6) }));

    const go = (name, t = 0) => { phase = name; pt = t; };
    function fly(to, dur, peak, done) { flight = { a: { x: ball.x, y: ball.y, z: ball.z }, b: to, t: 0, dur, peak, done }; ball.trail.length = 0; }
    function shout(text, color = '#fff') { msg = { text, color, t: 0 }; }
    const hop = p => { if (p.z <= 0) p.vz = 4.6; };
    const pose = (p, name) => { p.pose = name; p.pt = .45; };
    const home = () => men.forEach(p => { p.tx = p.hx; p.ty = p.hy; });
    const nearest = (list, q) => list.reduce((a, b) => (Math.hypot(b.x - q.x, b.y - q.y) < Math.hypot(a.x - q.x, a.y - q.y) ? b : a));

    function newServe() {
      home(); ball.hot = 0; flight = null; blockers = [];
      const s = serverSide ? them[4] : us[4];
      s.tx = serverSide ? 9.7 : -9.7; s.ty = 1; s.x = s.tx; s.y = s.ty;
      ball.x = s.tx + (serverSide ? -.4 : .4); ball.y = 1; ball.z = 1.1;
      needle = 0; go(serverSide ? 'theirServe' : 'serve');
    }
    function point(side, why) {
      if (phase === 'point') return;
      score[side]++; serverSide = side; cheer = side ? .4 : 1.2;
      shout(why, side ? '#ff8f7a' : '#ffd23f');
      men.filter(p => p.side === side).forEach(p => { pose(p, 'cheer'); p.pt = 1.6; hop(p); });
      api.sfx(side ? 'bad' : 'great'); slow = 1; ring = null; go('point');
    }

    /* ---- Saque ---- */
    const power = () => (1 - Math.cos(needle * 2.6)) / 2;
    function serve() {
      const v = power(), off = Math.abs(v - .75), s = us[4];
      pose(s, 'hit'); hop(s); ball.z = 2.4; s.tx = s.hx; s.ty = s.hy; api.sfx('hit');
      if (v > .94) { shout('¡Fuera!'); fly({ x: 10.6, y: rand(-3, 3), z: 0 }, .9, 1.6, () => point(1, 'Saque largo')); go('fly'); return; }
      if (v < .3) { shout('Muy flojo'); fly({ x: -.3, y: .5, z: 1.4 }, .6, .9, () => point(1, 'Se quedó en la red')); go('fly'); return; }
      const ace = off < .035;
      shout(off < .1 ? '¡Saque perfecto!' : 'Buen saque', off < .1 ? '#ffd23f' : '#fff');
      const at = { x: rand(5, 7.5), y: rand(-3, 3), z: ace ? 0 : .7 };
      fly(at, ace ? .62 : .85, 1.5, () => (ace ? point(0, '¡As!') : rivalPlay(off < .1 ? .55 : .8)));
      if (!ace) { const r = nearest(them.slice(3), at); r.tx = at.x + .3; r.ty = at.y; }
      go('fly');
    }

    /* ---- Jugada del rival: recibe, coloca y remata hacia un receptor ---- */
    function rivalPlay(skill) {
      const r = nearest(them, ball); pose(r, 'bump'); api.sfx('hit'); go('fly');
      if (Math.random() > skill + .28) { shout('Mala recepción'); fly({ x: rand(8, 11), y: rand(-6, 6), z: 0 }, .9, 3, () => point(0, '¡Punto!')); return; }
      fly({ x: 1.1, y: .6, z: 2.2 }, 1, 3.4, () => {
        const at = them[Math.floor(rand(3))]; pose(them[1], 'set'); api.sfx('tap');
        at.tx = 1.2; at.ty = at.hy;
        fly({ x: .9, y: at.hy, z: 3.2 }, .95, 2.6, () => { hop(at); pose(at, 'hit'); incoming(rand(-6.6, -3.6), rand(-3.2, 3.2), .92, true); });
        setTimeoutGame(.72, () => hop(at));
      });
    }
    const later = [];
    const setTimeoutGame = (t, run) => later.push({ t, run });

    /* ---- Recepción con anillo: se pulsa cuando el anillo toca el círculo ---- */
    function incoming(x, y, dur, spike) {
      const r = nearest(us, { x, y });
      r.tx = x - .3; r.ty = y; ring = { p: r, x, y, pressed: null }; slow = .5;
      ball.hot = spike ? 1 : 0; api.sfx(spike ? 'smash' : 'hit');
      fly({ x, y, z: .75 }, dur, spike ? .25 : 1.6, () => {});
      go('receive');
    }
    function grade(d) {
      const a = Math.abs(d);
      return a < .055 ? ['PERFECTO', 1, '#ffd23f'] : a < .11 ? ['BIEN', .8, '#8fe0ff'] : a < .19 ? ['JUSTO', .55, '#fff'] : null;
    }
    function receive() {
      const d = flight.t - flight.dur, g = grade(d);
      ring.pressed = d;
      if (!g) { if (d < 0) { shout('Temprano', '#ff8f7a'); ring.fail = true; } return; }
      good(g);
    }
    function good([word, q, color]) {
      const p = ring.p; ring = null; slow = 1; ball.hot = 0; pose(p, 'bump'); api.sfx('good');
      shout(word, color); setQ = q;
      if (q === 1) cheer = .4;
      fly({ x: -.9 - (1 - q) * 2, y: .4, z: 2.1 }, 1.05, 3.6, () => { pose(us[1], 'set'); chooseStart(); });
      go('fly');
    }

    /* ---- Elegir rematador ---- */
    function chooseStart() {
      const total = habit.who.reduce((a, b) => a + b, 0);
      // El bloqueo se carga hacia quien más repites
      const fav = habit.who.indexOf(Math.max(...habit.who));
      blockAt = total > 1 && Math.random() < .35 + .5 * habit.who[fav] / total ? fav : Math.floor(rand(3));
      blockers = [them[blockAt], them[blockAt === 1 ? pick([0, 2]) : 1]];
      choice = 1; slow = .34; go('choose');
      ball.z = 2.5; fly({ x: -.9, y: .2, z: 3.4 }, .9, .7, () => pickAttacker(choice));
    }
    function pickAttacker(i) {
      if (phase !== 'choose') return;
      choice = i; habit.who[i]++;
      const a = us[i]; a.tx = -.75; a.ty = a.hy; a.x = Math.min(a.x, -1.6);
      them.slice(0, 3).forEach((p, k) => { p.tx = .55; p.ty = blockers.includes(p) ? them[blockAt].hy + (k === blockAt ? -.3 : k > blockAt ? .75 : -.95) : p.hy; });
      aim = { x: 5, y: 0 }; api.sfx('tap');
      fly({ x: -.7, y: a.hy, z: 3.3 }, .85, 1.8, () => { hop(a); hop(blockers[0]); hop(blockers[1]); go('aim'); slow = .34; flight = null; });
      go('fly'); slow = 1;
    }

    /* ---- Remate ---- */
    const zoneOf = y => (y < -1.5 ? 0 : y > 1.5 ? 2 : 1);
    function spike(at) {
      if (phase !== 'aim') return;
      const a = us[choice], tip = at.x < 2.6, z = zoneOf(at.y);
      slow = 1; pose(a, 'hit'); ball.hot = tip ? 0 : 1; api.sfx(tip ? 'hit' : 'smash'); if (!tip) shake = .16;
      const err = (1 - setQ) * 1.5, to = { x: at.x + rand(-err, err), y: at.y + rand(-err, err), z: 0 };
      const total = habit.zone.reduce((p, q) => p + q, 0), read = total > 1 ? habit.zone[z] / total : 0;
      habit.zone[z]++;
      // Bloqueo: tapa a quien esperaban, sobre todo si el tiro va recto por delante de ellos
      const straight = Math.abs(at.y - a.hy) < 2.3;
      if (!tip && blockAt === choice && Math.random() < (straight ? .72 : .2)) {
        them.slice(0, 3).forEach(p => blockers.includes(p) && pose(p, 'block'));
        fly({ x: .1, y: a.hy, z: 2.8 }, .12, 0, () => { api.sfx('smash'); fly({ x: rand(-3, -1.5), y: a.hy + rand(-1, 1), z: 0 }, .45, .2, () => point(1, 'Te bloquearon')); });
        go('fly'); return;
      }
      if (Math.abs(to.y) > 4.5 || to.x > 9) { fly(to, .5, .1, () => point(1, 'Fuera por poco')); go('fly'); return; }
      // Defensa: llega quien está cerca, y se adelanta a la zona que más usas
      const d = nearest(them.slice(3), to), far = Math.hypot(d.x - to.x, d.y - to.y);
      const dig = tip ? .3 + (habit.tip || 0) * .22 : clamp(1.12 - far * .34, .12, .85) + read * .28 - setQ * .12;
      if (tip) habit.tip = (habit.tip || 0) + 1;
      d.tx = lerp(d.x, to.x, .8); d.ty = lerp(d.y, to.y, .8);
      const dug = Math.random() < dig;
      fly({ ...to, z: dug ? .5 : 0 }, tip ? .75 : .46, tip ? .8 : .1, () => (dug ? (shout('¡La levantan!'), home(), rivalPlay(.9)) : point(0, tip ? '¡Finta!' : '¡PUNTO!')));
      go('fly');
    }

    function act() {
      if (phase === 'serve' && pt > .25) serve();
      else if (phase === 'receive' && ring && !ring.fail) receive();
      else if (phase === 'choose') pickAttacker(choice);
      else if (phase === 'aim') spike(aim);
    }

    function update(real) {
      const dt = real * slow;
      pt += real; shake = Math.max(0, shake - real); cheer = Math.max(0, cheer - real * .5);
      if (msg && (msg.t += real) > 1.3) msg = null;
      for (const l of later.slice()) if ((l.t -= dt) <= 0) { later.splice(later.indexOf(l), 1); l.run(); }
      for (const p of men) {
        const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), v = Math.min(d, 6.2 * dt);
        if (d > .04) { p.x += dx / d * v; p.y += dy / d * v; p.walk += dt * 13; } else p.walk = 0;
        if (p.z > 0 || p.vz > 0) { p.z += p.vz * dt; p.vz -= 9.8 * dt; if (p.z <= 0) { p.z = 0; p.vz = 0; if (p.pose === 'cheer') p.vz = 3; } }
        p.pt -= dt;
      }
      if (flight) {
        const f = flight; f.t += dt;
        const k = clamp(f.t / f.dur);
        ball.x = lerp(f.a.x, f.b.x, k); ball.y = lerp(f.a.y, f.b.y, k); ball.z = lerp(f.a.z, f.b.z, k) + 4 * f.peak * k * (1 - k) * .5;
        ball.trail.unshift(scr(ball.x, ball.y, ball.z)); ball.trail.length = Math.min(ball.trail.length, 14);
        if (phase !== 'receive' && f.t >= f.dur) { flight = null; f.done(); }
      }
      if (phase === 'serve') needle += real;
      if (phase === 'theirServe' && pt > 1.1) { const s = them[4]; pose(s, 'hit'); s.tx = s.hx; s.ty = s.hy; ball.z = 2.4; incoming(rand(-6.5, -4), rand(-3, 3), 1.05, false); }
      if (phase === 'receive') {
        const over = flight.t - flight.dur;
        if (over > .19 || (ring.fail && over > 0)) { const late = !ring.fail; ring = null; slow = 1; flight = null; if (late) shout('Tarde', '#ff8f7a'); ball.z = 0; point(1, late ? 'Tarde: punto rival' : 'Temprano: punto rival'); }
      }
      if (phase === 'aim') {
        aim.x = clamp(aim.x + ((api.held.right ? 1 : 0) - (api.held.left ? 1 : 0)) * real * 7, 1, 8.8);
        aim.y = clamp(aim.y + ((api.held.down ? 1 : 0) - (api.held.up ? 1 : 0)) * real * 7, -4.2, 4.2);
        us[choice].z = Math.max(us[choice].z, .75); them.slice(0, 3).forEach(p => { if (blockers.includes(p)) p.z = Math.max(p.z, .7); });
        if (pt > 3.2) spike(aim);
      }
      if (phase === 'point' && pt > 1.7) {
        if (Math.max(...score) >= GOAL) api.end(score[0] > score[1], score[0] > score[1] ? '¡Set para tu equipo!' : 'El set se escapó', `${score[0]} a ${score[1]}. ${score[0] > score[1] ? 'Variaste bien el ataque.' : 'El rival aprende lo que repites: cambia de rematador y de zona.'}`);
        else newServe();
      }
      coach();
    }
    function coach() {
      api.button('act', { label: phase === 'serve' ? 'SACAR' : phase === 'receive' ? 'RECIBIR' : phase === 'choose' ? 'ELEGIR' : phase === 'aim' ? 'REMATAR' : '…' });
      const worst = habit.who.findIndex(n => n > 2);
      api.hint(phase === 'serve' ? 'Saca cuando la aguja pase por la zona amarilla.'
        : phase === 'theirServe' ? 'Saca el rival. Atento al anillo.'
        : phase === 'receive' ? 'Pulsa justo cuando el anillo toque el círculo.'
        : phase === 'choose' ? (worst >= 0 ? 'Ya esperan al que más repites. Busca a quien tenga menos bloqueo.' : 'Elige quién remata: mejor quien no tenga rivales delante.')
        : phase === 'aim' ? 'Toca dónde quieres que caiga: lejos de los defensas, o corto para una finta.'
        : phase === 'point' ? (score[0] + score[1] > 1 ? 'Cambia de rematador y de zona: el rival aprende lo que repites.' : 'Punto jugado. Se prepara el siguiente saque.')
        : 'Jugada en curso…');
    }

    /* ---- Dibujo ---- */
    const bg = document.createElement('canvas'); bg.width = api.W; bg.height = api.H;
    (function () {
      const g = bg.getContext('2d'), quad = (c, x0, x1, y0, y1) => { g.fillStyle = c; g.beginPath(); for (const q of [scr(x0, y0), scr(x1, y0), scr(x1, y1), scr(x0, y1)]) g.lineTo(q.x, q.y); g.fill(); };
      const edge = scr(0, -7).y;
      g.fillStyle = '#0b1a30'; g.fillRect(0, 0, api.W, api.H); g.fillStyle = '#132a4c'; g.fillRect(0, 60, api.W, edge - 60);
      g.fillStyle = '#1c477f'; g.fillRect(0, edge, api.W, api.H); quad('#24539e', -13, 13, -7, 6.6); quad('#ff6b4a', -9, 9, -4.5, 4.5); quad('#e55a3b', -3, 3, -4.5, 4.5);
      g.strokeStyle = '#fff'; g.lineWidth = 4 * K;
      for (const [a, b] of [[[-9, -4.5], [9, -4.5]], [[-9, 4.5], [9, 4.5]], [[-9, -4.5], [-9, 4.5]], [[9, -4.5], [9, 4.5]], [[-3, -4.5], [-3, 4.5]], [[3, -4.5], [3, 4.5]], [[0, -4.5], [0, 4.5]]]) { const p = scr(...a), q = scr(...b); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
      g.fillStyle = '#0b1a30'; g.fillRect(0, edge - 34, api.W, 34);
      const names = ['SEGUROS ANDES', 'BEBIDAS RAYO', 'PANADERÍA LA ESPIGA', 'TRANSPORTES CÓNDOR', 'FERRETERÍA EL MARTILLO'];
      for (let x = 10, i = 0; x < api.W; i++) { g.font = '800 17px Archivo, sans-serif'; const w = g.measureText(names[i % 5]).width + 34; g.fillStyle = i % 2 ? '#ffd23f' : '#e8eef8'; g.fillRect(x, edge - 31, w - 6, 28); api.text(g, names[i % 5], x + w / 2 - 3, edge - 16, 17, '#0b1a30', { line: 0 }); x += w; }
    })();
    function person(g, p) {
      const b = scr(p.x, p.y, p.z), f = p.side ? -1 : 1, t = api.time, air = p.z > .2, moving = p.walk > 0, act = p.pt > 0 ? p.pose : '', ph = p.num * 1.7;
      const sh = scr(p.x, p.y); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(sh.x, sh.y, 17 * K, 6 * K, 0, 0, 7); g.fill();
      g.save(); g.translate(b.x, b.y); g.scale(1.2 * K, 1.2 * K); g.lineCap = 'round'; g.lineJoin = 'round';
      const line = (c, w, ...q) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); q.forEach(a => g.lineTo(...a)); g.stroke(); }, rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
      const low = act === 'bump', sw = moving ? Math.sin(p.walk) * 6 : 0, bend = low ? 1.1 : air ? .9 : moving ? .3 : .55 + .2 * Math.sin(t * 3.2 + ph), drop = bend * 9, hip = -32 + drop;
      for (const s of [-1, 1]) { const foot = air ? [s * 7 - f * 5, -9] : [s * (5 + bend * 3) + sw * -s, -2], knee = [s * (5 + bend * 2) + f * bend * 8 - s * sw * .6, (hip + foot[1]) / 2]; line(p.skin, 6, [s * 4, hip], knee, foot); rect('#f4f4f4', foot[0] - 5, foot[1] - 2, 10, 5); rect('#f2f2f2', knee[0] - 4, knee[1] - 3, 8, 6); }
      rect(p.shorts, -10, hip - 10, 20, 12); rect(p.jersey, -11, hip - 36, 22, 28); rect('rgba(0,0,0,.2)', 3, hip - 36, 8, 28); rect(p.trim, -11, hip - 36, 22, 4);
      api.text(g, String(p.num), 0, hip - 20, 14, p.trim, { line: 0, weight: 800 });
      const y = hip - 31, a = act === 'bump' ? [[f * 12, y + 16], [f * 22, y + 20]] : act === 'set' ? [[f * 12, y - 12], [f * 9, y - 26]] : act === 'hit' ? [[f * 14, y - 12], [f * 24, y - 18 + (.45 - p.pt) * 70]] : act === 'block' || act === 'cheer' || (air && phase === 'aim') ? [[7, y - 16], [6 * f, y - 32]] : air ? [[f * 12, y - 10], [f * 10, y - 24]] : moving ? [[f * 6 + sw, y + 10], [f * 14 + sw, y + 16]] : [[f * 9, y + 10], [f * 15, y + 15 + Math.sin(t * 3.2 + ph) * 1.5]];
      line(p.skin, 5, [-10, y], [a[0][0] - 6, a[0][1]], [a[1][0] - 4, a[1][1]]); line(p.skin, 5, [10, y], a[0], a[1]);
      g.fillStyle = p.skin; g.beginPath(); g.arc(2 * f, hip - 46, 9, 0, 7); g.fill(); g.strokeStyle = p.hair; g.lineWidth = 6; g.lineCap = 'butt'; g.beginPath(); g.arc(2 * f, hip - 47, 8.5, Math.PI, 0); g.stroke(); g.fillStyle = '#1b1b2f'; g.beginPath(); g.arc(7 * f, hip - 46, 1.6, 0, 7); g.fill();
      g.restore();
    }
    function net(g) {
      const a = scr(0, -4.7), b = scr(0, 4.7), h = z => z * S * .78;
      g.strokeStyle = '#d9dee8'; g.lineWidth = 7 * K; for (const q of [a, b]) { g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x, q.y - h(2.55)); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.5; g.beginPath();
      for (let i = 0; i <= 16; i++) { const x = lerp(a.x, b.x, i / 16), y = lerp(a.y, b.y, i / 16); g.moveTo(x, y - h(1.4)); g.lineTo(x, y - h(NET_TOP)); }
      for (let z = 1.4; z < NET_TOP; z += .2) { g.moveTo(a.x, a.y - h(z)); g.lineTo(b.x, b.y - h(z)); } g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 7 * K; g.beginPath(); g.moveTo(a.x, a.y - h(NET_TOP)); g.lineTo(b.x, b.y - h(NET_TOP)); g.stroke();
    }
    newServe(); update(0);
    return {
      press(id) {
        if (id === 'act') act();
        if (phase === 'choose' && (id === 'up' || id === 'down')) { choice = clamp(choice + (id === 'up' ? -1 : 1), 0, 2); api.sfx('tap'); }
      },
      down(q) {
        if (phase === 'choose') {
          const d = us.slice(0, 3).map(p => { const s = scr(p.hx, p.hy, .9); return Math.hypot(s.x - q.x, s.y - q.y); }), i = d.indexOf(Math.min(...d));
          if (d[i] < 110) pickAttacker(i);
        } else if (phase === 'aim') this.move(q, true); else act();
      },
      move(q) { if (phase === 'aim') { const c = floorAt(q); aim = { x: clamp(c.x, 1, 8.8), y: clamp(c.y, -4.2, 4.2) }; } },
      up(q) { if (phase === 'aim' && pt > .12) { if (floorAt(q).x > -.5) spike(aim); } },
      update,
      draw(g) {
        g.drawImage(bg, 0, 0);
        const edge = scr(0, -7).y - 44, rows = api.tall ? 6 : 5;
        for (const c of crowd) { const r = c.r % rows, y = 96 + r * (edge - 96) / (rows - 1) + (cheer > 0 ? Math.sin(api.time * 9 + c.p) * 6 * Math.min(1, cheer) : 0), s = .8 + r * .08; g.globalAlpha = .62 + r * .05; g.fillStyle = c.c; g.fillRect(c.x - 8 * s, y - 7 * s, 16 * s, 20 * s); g.fillStyle = c.s; g.beginPath(); g.arc(c.x, y - 14 * s, 7 * s, 0, 7); g.fill(); }
        g.globalAlpha = 1;
        g.save(); if (shake) g.translate(Math.sin(api.time * 90) * shake * 40, 0);
        if (phase === 'aim') {
          const c = scr(aim.x, aim.y), a = scr(us[choice].x, us[choice].y, 3.1);
          g.strokeStyle = '#ffd23f'; g.lineWidth = 4; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(c.x, c.y); g.stroke(); g.setLineDash([]);
          for (const r of [30, 12]) { g.beginPath(); g.ellipse(c.x, c.y, (r + Math.sin(api.time * 9) * 2) * K * 1.2, r * .55 * K * 1.2, 0, 0, 7); g.stroke(); }
          api.text(g, aim.x < 2.6 ? 'FINTA' : 'REMATE', c.x, c.y + 40, 24 * FS, '#ffd23f');
        }
        const s = scr(ball.x, ball.y); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(s.x, s.y, 12 * K, 5 * K, 0, 0, 7); g.fill();
        const list = men.slice().sort((a, b) => a.y - b.y);
        list.filter(p => p.x <= 0).forEach(p => person(g, p)); net(g); list.filter(p => p.x > 0).forEach(p => person(g, p));
        ball.trail.forEach((q, i) => { g.globalAlpha = (ball.hot ? .55 : .22) * (1 - i / 14); g.fillStyle = ball.hot ? '#ffd23f' : '#fff'; g.beginPath(); g.arc(q.x, q.y, 13 * K * (1 - i / 18), 0, 7); g.fill(); });
        g.globalAlpha = 1;
        const b = scr(ball.x, ball.y, ball.z), R = 13 * Math.sqrt(K);
        g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(b.x, b.y, R, 0, 7); g.fill(); g.strokeStyle = '#24539e'; g.lineWidth = 3; g.beginPath(); g.arc(b.x - R * .5, b.y - R * .4, R, 0, 1.5); g.stroke(); g.strokeStyle = '#0b1a30'; g.lineWidth = 2; g.beginPath(); g.arc(b.x, b.y, R, 0, 7); g.stroke();
        if (phase === 'receive' && ring) {
          const c = scr(ring.x, ring.y, .8), left = Math.max(0, flight.dur - flight.t), r = 34 * FS, hot = left < .11;
          g.strokeStyle = 'rgba(11,26,48,.7)'; g.lineWidth = 11; g.beginPath(); g.arc(c.x, c.y, r, 0, 7); g.stroke(); g.strokeStyle = '#ffd23f'; g.lineWidth = 6; g.stroke();
          g.strokeStyle = ring.fail ? '#ff5a4a' : hot ? '#7dff9a' : '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(c.x, c.y, r + left * 170, 0, 7); g.stroke();
        }
        if (phase === 'choose') us.slice(0, 3).forEach((p, i) => {
          const c = scr(p.hx, p.hy), on = i === choice, n = (blockAt === i) + (blockers.includes(them[i]));
          g.strokeStyle = on ? '#ffd23f' : '#fff'; g.lineWidth = on ? 6 : 3; g.beginPath(); g.ellipse(c.x, c.y, 34 * FS, 15 * FS, 0, 0, 7); g.stroke();
          const w = 150 * FS, x = c.x - w - 26, y = c.y - 58 * K; g.fillStyle = on ? '#ffd23f' : '#e8eef8'; g.fillRect(x, y, w, 40 * FS); api.text(g, n > 1 ? 'Bloqueo doble' : n ? 'Un bloqueo' : '¡Libre!', x + w / 2, y + 21 * FS, 19 * FS, '#0b1a30', { line: 0 });
        });
        g.restore();
        if (phase === 'serve') {
          const w = Math.min(520, api.W - 80), x = OX - w / 2, y = api.H - 92; g.fillStyle = '#0b1a30'; g.fillRect(x - 6, y - 6, w + 12, 46); g.fillStyle = '#2d4b78'; g.fillRect(x, y, w, 34); g.fillStyle = '#ffd23f'; g.fillRect(x + w * .65, y, w * .2, 34); g.fillStyle = '#ff6b4a'; g.fillRect(x + w * .94, y, w * .06, 34); g.fillStyle = '#fff'; g.fillRect(x + w * power() - 4, y - 12, 8, 58);
        }
        // Marcador
        const w = 420; g.fillStyle = '#0b1a30'; g.fillRect(OX - w / 2, 10, w, 56);
        api.text(g, 'TU CLUB', OX - 132, 39, 24, '#ffd23f', { line: 0 }); api.text(g, 'RIVAL', OX + 132, 39, 24, '#7fe0b2', { line: 0 }); g.fillStyle = '#fff'; g.fillRect(OX - 58, 14, 116, 48); api.text(g, `${score[0]} - ${score[1]}`, OX, 40, 36, '#0b1a30', { line: 0, weight: 900 });
        if (msg) api.text(g, msg.text, OX, api.tall ? 210 : 190, (api.tall ? 54 : 60) * (1 + Math.max(0, .15 - msg.t) * 2), msg.color, { weight: 900, alpha: (1.3 - msg.t) * 3 });
      },
      debug: () => ({ phase, score, power: power(), ring, flight, aim, blockAt, choice, act, spike, pickAttacker }),
    };
  },
});
