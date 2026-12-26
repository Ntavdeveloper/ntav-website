/* NTAV · marco común de las minidemos.
   Cada minidemo es un archivo assets/demos/<id>.js que llama a NTAVDemo.define(id, {...}).
   Aquí están el lienzo, los controles, la pausa, el sonido y las pantallas de inicio y final.
   El juego solo recibe `api` y devuelve { update(dt), draw(g), press, release, down, move, up }. */
(() => {
  'use strict';

  const VERSION = new URL(document.currentScript.src).search;
  const FOLDER = new URL('.', document.currentScript.src).href;
  const STEP = 1 / 60;
  const defs = {};
  const waiting = {};
  const instances = [];

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };

  /* ---- Carga ---- */
  function define(id, def) {
    defs[id] = def;
    (waiting[id] || []).forEach(done => done(def));
  }
  function load(id) {
    if (defs[id]) return Promise.resolve(defs[id]);
    return new Promise((ok, fail) => {
      if (waiting[id]) { waiting[id].push(ok); return; }
      waiting[id] = [ok];
      const s = el('script');
      s.src = FOLDER + id + '.js' + VERSION;
      s.onerror = () => { delete waiting[id]; fail(new Error('No se pudo cargar ' + id)); };
      document.head.append(s);
    });
  }
  const images = {};
  function image(name) {
    return images[name] || (images[name] = new Promise((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => { delete images[name]; fail(new Error('No se pudo cargar ' + name)); };
      i.src = FOLDER + name + VERSION;
    }));
  }

  /* ---- Sonido: unos pocos tonos sintetizados, sin archivos ---- */
  let audio = null;
  let muted = false;
  try { muted = localStorage.getItem('ntav-demo-mudo') === '1'; } catch { /* almacenamiento bloqueado */ }
  // nombre: [forma de onda, frecuencia inicial, frecuencia final, duración, volumen]
  const TONES = {
    tap: ['sine', 520, 760, .07, .05], hit: ['triangle', 240, 110, .12, .14], smash: ['sawtooth', 320, 60, .22, .09],
    good: ['triangle', 520, 1040, .18, .08], great: ['triangle', 660, 1580, .32, .08], bad: ['square', 190, 90, .25, .04],
    jump: ['sine', 260, 560, .13, .07], shot: ['square', 620, 170, .06, .025], coin: ['sine', 980, 1470, .1, .05],
    warn: ['square', 440, 440, .09, .03], win: ['triangle', 523, 1568, .7, .09], lose: ['triangle', 330, 98, .7, .08],
  };
  function sfx(name) {
    if (muted || !audio) return;
    const [type, f0, f1, dur, vol] = TONES[name];
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + dur);
  }
  function wakeAudio() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!audio && Ctx) audio = new Ctx();
    if (audio?.state === 'suspended') audio.resume();
  }

  /* ---- Ayudas de dibujo ---- */
  function text(g, str, x, y, size, fill, o = {}) {
    g.save();
    g.font = `${o.weight || 800} ${size}px ${o.font || 'Archivo, system-ui, sans-serif'}`;
    g.textAlign = o.align || 'center';
    g.textBaseline = 'middle';
    if (o.alpha !== undefined) g.globalAlpha *= clamp(o.alpha);
    if (o.line !== 0) {
      g.lineJoin = 'round';
      g.lineWidth = o.line || size * .24;
      g.strokeStyle = o.stroke || 'rgba(5,8,20,.85)';
      g.strokeText(str, x, y);
    }
    g.fillStyle = fill;
    g.fillText(str, x, y);
    g.restore();
  }

  /* ---- Una minidemo en la página ---- */
  class Demo {
    constructor(root) {
      this.root = root;
      this.id = root.dataset.demo;
      this.state = 'idle';       // idle, play, pause, end
      this.game = null;
      this.floats = [];
      this.build();
      instances.push(this);
    }

    build() {
      const r = this.root;
      r.classList.add('demo');
      this.hintBox = el('p', 'demo-hint');
      this.hintBox.setAttribute('aria-live', 'polite');
      this.stage = el('div', 'demo-stage');
      this.canvas = el('canvas');
      this.canvas.tabIndex = 0;
      this.canvas.setAttribute('role', 'img');
      this.g = this.canvas.getContext('2d');
      this.cover = el('div', 'demo-cover');
      this.stage.append(this.canvas, this.cover);
      this.pad = el('div', 'demo-pad');
      const foot = el('div', 'demo-foot');
      this.keys = el('p', 'demo-keys');
      this.pauseBtn = el('button', 'demo-small', 'Pausa');
      this.soundBtn = el('button', 'demo-small');
      for (const b of [this.pauseBtn, this.soundBtn]) b.type = 'button';
      foot.append(this.keys, this.pauseBtn, this.soundBtn);
      r.replaceChildren(this.hintBox, this.stage, this.pad, foot);

      const label = () => {
        this.soundBtn.textContent = muted ? 'Sonido: no' : 'Sonido: sí';
        this.soundBtn.setAttribute('aria-pressed', String(!muted));
      };
      label();
      this.soundBtn.addEventListener('click', () => {
        muted = !muted;
        try { localStorage.setItem('ntav-demo-mudo', muted ? '1' : '0'); } catch { /* da igual */ }
        label();
      });
      this.pauseBtn.disabled = true;
      this.pauseBtn.addEventListener('click', () => (this.state === 'play' ? this.pause() : this.resume()));
      this.showCover({ title: 'Cargando…' });
      this.bindInput();
    }

    async prepare() {
      if (this.ready) return this.ready;
      this.ready = (async () => {
        const def = this.def = await load(this.id);
        const names = def.images || [];
        const list = await Promise.all(names.map(image));
        this.img = Object.fromEntries(names.map((n, i) => [n.replace(/\.\w+$/, ''), list[i]]));
        if (def.font) await document.fonts?.load(`700 16px ${def.font}`).catch(() => {});
        this.canvas.setAttribute('aria-label', 'Minidemo de ' + def.name);
        this.keys.textContent = matchMedia('(pointer: coarse)').matches ? def.touch : def.keys;
        this.resize();
        this.start(def.modes?.[0].id, true);
        this.intro();
        new ResizeObserver(() => this.resize()).observe(this.stage);
      })();
      this.ready.catch(() => {
        this.ready = null;
        this.showCover({ title: 'La minidemo no ha cargado', text: 'Revisa tu conexión e inténtalo otra vez.', actions: [['Reintentar', () => this.prepare()]] });
      });
      return this.ready;
    }

    /* El lienzo tiene dos formatos: ancho para ordenador y alto para celular. */
    resize() {
      const w = this.root.clientWidth;
      if (!w || !this.def) return;
      const [W, H] = w < 560 ? this.def.tall : this.def.wide;
      const changed = W !== this.W || H !== this.H;
      if (changed && (this.state === 'play' || this.state === 'pause')) return this.fit();
      this.W = W;
      this.H = H;
      this.stage.style.aspectRatio = `${W} / ${H}`;
      this.root.style.setProperty('--demo-ratio', W / H);
      this.fit();
      if (changed && this.game && this.state === 'idle') this.start(this.mode, true);
      else this.paint();
    }
    fit() {
      const box = this.stage.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(box.width * dpr), h = Math.round(box.height * dpr);
      if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
      this.paint();
    }

    intro() {
      const d = this.def;
      const actions = d.modes
        ? d.modes.map(m => [m.name, () => this.play(m.id)])
        : [['Jugar', () => this.play()]];
      this.hint(d.goal);
      this.showCover({ title: d.name, text: d.intro, actions });
    }

    showCover({ title, text: body, actions = [], link }) {
      const c = this.cover;
      c.replaceChildren(el('strong', 'demo-title', title));
      if (body) c.append(el('p', '', body));
      const row = el('div', 'demo-actions');
      actions.forEach(([label, run], i) => {
        const b = el('button', i && !this.def?.modes ? 'btn' : 'btn btn-primary', label);
        b.type = 'button';
        b.addEventListener('click', run);
        row.append(b);
      });
      if (link) {
        const a = el('a', 'btn', link[0]);
        a.href = link[1];
        a.addEventListener('click', () => this.root.closest('dialog')?.close());
        row.append(a);
      }
      if (row.children.length) c.append(row);
      c.hidden = false;
    }

    start(mode, still) {
      this.mode = mode;
      this.floats = [];
      this.time = 0;
      this.held = {};
      this.pointer = null;
      this.buttons(this.def.buttons?.(mode) || []);
      this.game = this.def.start(this.api(), mode);
      if (still) this.paint();
    }

    play(mode = this.mode) {
      wakeAudio();
      instances.forEach(d => d !== this && d.state === 'play' && d.pause());
      this.state = 'idle';
      this.resize();
      this.start(mode);
      this.run();
      sfx('tap');
    }
    run() {
      this.state = 'play';
      this.cover.hidden = true;
      this.root.classList.add('is-playing');
      this.pauseBtn.disabled = false;
      this.pauseBtn.textContent = 'Pausa';
      this.canvas.focus({ preventScroll: true });
      this.last = 0;
      this.debt = 0;
      cancelAnimationFrame(this.raf);
      this.raf = requestAnimationFrame(t => this.loop(t));
    }
    halt() {
      cancelAnimationFrame(this.raf);
      this.releaseAll();
      this.root.classList.remove('is-playing');
    }
    pause() {
      if (this.state !== 'play') return;
      this.state = 'pause';
      this.halt();
      this.pauseBtn.textContent = 'Seguir';
      this.showCover({ title: 'En pausa', actions: [['Seguir', () => this.resume()], ['Empezar de nuevo', () => this.play()]] });
    }
    resume() {
      if (this.state !== 'pause') return;
      wakeAudio();
      this.run();
    }
    end(won, title, body) {
      if (this.state !== 'play') return;
      this.state = 'end';
      this.halt();
      this.pauseBtn.disabled = true;
      sfx(won ? 'win' : 'lose');
      const d = this.def;
      const actions = d.modes
        ? d.modes.map(m => [m.id === this.mode ? 'Repetir ' + m.name.toLowerCase() : m.name, () => this.play(m.id)])
        : [['Jugar otra vez', () => this.play()]];
      this.hint(d.outro);
      this.showCover({ title, text: body, actions, link: this.root.dataset.link ? [this.root.dataset.linkText, this.root.dataset.link] : null });
    }

    loop(t) {
      if (this.state !== 'play') return;
      if (this.last) this.debt = Math.min(this.debt + (t - this.last) / 1000, .1);
      this.last = t;
      while (this.debt >= STEP && this.state === 'play') { this.tick(STEP); this.debt -= STEP; }
      this.paint();
      if (this.state === 'play') this.raf = requestAnimationFrame(n => this.loop(n));
    }
    tick(dt) {
      this.time += dt;
      for (const f of this.floats) f.t += dt;
      this.floats = this.floats.filter(f => f.t < f.life);
      this.game.update(dt);
    }
    paint() {
      if (!this.game) return;
      const g = this.g;
      g.setTransform(this.canvas.width / this.W, 0, 0, this.canvas.height / this.H, 0, 0);
      g.imageSmoothingEnabled = !this.def.pixel;
      g.clearRect(0, 0, this.W, this.H);
      this.game.draw(g);
    }

    /* ---- Entrada ---- */
    buttons(list) {
      this.padMap = {};
      this.pad.replaceChildren(...list.map(b => {
        const e = el('button', 'demo-key' + (b.big ? ' is-big' : ''), b.label);
        e.type = 'button';
        if (b.name) e.setAttribute('aria-label', b.name);
        this.padMap[b.id] = e;
        e.addEventListener('pointerdown', ev => { ev.preventDefault(); e.setPointerCapture?.(ev.pointerId); this.press(b.id); });
        for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, () => this.release(b.id));
        // Con teclado o lector de pantalla no hay pointerdown: detail es 0
        e.addEventListener('click', ev => { if (ev.detail === 0) { this.press(b.id); this.release(b.id); } });
        return e;
      }));
      this.pad.classList.toggle('is-touch-only', list.length > 0 && list.every(b => b.touch));
      this.pad.hidden = !list.length;
    }
    press(id) {
      if (this.state !== 'play' || this.held[id]) return;
      this.held[id] = true;
      this.game.press?.(id);
    }
    release(id) {
      if (!this.held?.[id]) return;
      this.held[id] = false;
      if (this.state === 'play') this.game.release?.(id);
    }
    releaseAll() {
      for (const k in this.held) this.held[k] = false;
      this.pointer = null;
    }
    bindInput() {
      this.root.addEventListener('keydown', e => {
        if (this.state !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') { e.preventDefault(); this.pause(); return; }
        if (e.target !== this.canvas) return;
        const id = this.def.keymap[e.code];
        if (!id) return;
        e.preventDefault();
        if (!e.repeat) this.press(id);
      });
      this.root.addEventListener('keyup', e => { const id = this.def?.keymap[e.code]; if (id) this.release(id); });
      const at = e => {
        const b = this.canvas.getBoundingClientRect();
        return { x: (e.clientX - b.left) / b.width * this.W, y: (e.clientY - b.top) / b.height * this.H, touch: e.pointerType !== 'mouse' };
      };
      this.canvas.addEventListener('pointerdown', e => {
        if (this.state !== 'play' || this.pointer) return;
        this.canvas.setPointerCapture(e.pointerId);
        this.pointer = { id: e.pointerId };
        this.game.down?.(at(e));
      });
      this.canvas.addEventListener('pointermove', e => {
        if (this.state !== 'play' || (this.pointer && this.pointer.id !== e.pointerId)) return;
        this.game.move?.(at(e), !!this.pointer);
      });
      const up = e => {
        if (this.pointer?.id !== e.pointerId) return;
        this.pointer = null;
        if (this.state === 'play') this.game.up?.(at(e));
      };
      this.canvas.addEventListener('pointerup', up);
      this.canvas.addEventListener('pointercancel', up);
      this.canvas.addEventListener('contextmenu', e => this.state === 'play' && e.preventDefault());
    }

    hint(str) { if (this.hintBox.textContent !== str) this.hintBox.textContent = str; }

    /* Lo que puede usar cada juego */
    api() {
      const demo = this;
      return {
        get W() { return demo.W; }, get H() { return demo.H; }, get time() { return demo.time; },
        tall: demo.W === demo.def.tall[0] && demo.H === demo.def.tall[1],
        img: demo.img, held: demo.held, sfx, text, clamp, lerp, rand, pick,
        hint: s => demo.hint(s),
        end: (...a) => demo.end(...a),
        button: (id, o) => {
          const b = demo.padMap[id];
          if (!b) return;
          if (o.label !== undefined && b.textContent !== o.label) b.textContent = o.label;
          if (o.off !== undefined && b.disabled !== o.off) b.disabled = o.off;
          if (o.on !== undefined) b.setAttribute('aria-pressed', String(o.on));
          if (o.glow !== undefined) b.classList.toggle('is-glow', o.glow);
        },
        // Textos que suben y se borran, en coordenadas del juego
        float: (str, x, y, color = '#fff', size = 18, life = 1) => demo.floats.push({ str, x, y, color, size, life, t: 0 }),
        drawFloats: (g, o) => {
          for (const f of demo.floats) text(g, f.str, f.x, f.y - f.t / f.life * f.size * 1.6, f.size * (1 + Math.max(0, .15 - f.t) * 2), f.color, { ...o, alpha: (1 - f.t / f.life) * 2 });
        },
      };
    }
  }

  /* ---- Arranque ---- */
  const near = 'IntersectionObserver' in window && new IntersectionObserver(list => list.forEach(e => {
    const d = instances.find(i => i.root === e.target);
    if (e.isIntersecting) d.prepare().catch(() => {});
  }), { rootMargin: '400px' });
  const seen = 'IntersectionObserver' in window && new IntersectionObserver(list => list.forEach(e => {
    if (e.intersectionRatio < .25) instances.find(i => i.stage === e.target)?.pause();
  }), { threshold: [0, .25] });
  function mount(root) {
    const d = new Demo(root);
    if (near) { near.observe(root); seen.observe(d.stage); } else d.prepare().catch(() => {});
    return d;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) instances.forEach(d => d.pause()); });

  window.NTAVDemo = { define, instances };

  document.querySelectorAll('[data-demo]').forEach(mount);

  /* En el inicio, los juegos sin página abren su minidemo en una ventana */
  document.querySelectorAll('[data-demo-open]').forEach(btn => {
    let dlg = null;
    btn.hidden = false;
    btn.addEventListener('click', () => {
      if (!dlg) {
        dlg = el('dialog', 'demo-dialog ' + (btn.dataset.demoTheme || ''));
        const name = btn.dataset.demoName;
        dlg.setAttribute('aria-label', 'Minidemo de ' + name);
        const close = el('button', 'demo-small demo-close', 'Cerrar');
        close.type = 'button';
        close.addEventListener('click', () => dlg.close());
        const box = el('div');
        box.dataset.demo = btn.dataset.demoOpen;
        dlg.append(close, box);
        document.body.append(dlg);
        const demo = mount(box);
        // Escape pausa la partida; si no se está jugando, cierra la ventana
        dlg.addEventListener('cancel', e => { if (demo.state === 'play') { e.preventDefault(); demo.pause(); } });
        dlg.addEventListener('close', () => { demo.pause(); document.documentElement.classList.remove('demo-open'); });
      }
      document.documentElement.classList.add('demo-open');
      dlg.showModal();
    });
  });
})();
