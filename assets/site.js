/* NTAV · comportamiento del sitio */
(() => {
  'use strict';

  /* ---- Configuración pública de Supabase (la clave publishable es segura en el navegador) ---- */
  const SUPABASE_URL = 'https://mayzsbfjrmchiiaydqrr.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_csaL2UMbCsoEBLxWzt2Nkw_1LUX3odx';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---- Cabecera, progreso y menú ---- */
  const header = $('.site-header');
  const progress = $('.scroll-progress');
  const menu = $('.menu-toggle');
  const nav = $('.nav');
  const onScroll = () => {
    const y = window.scrollY;
    header?.classList.toggle('scrolled', y > 12);
    if (progress) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  menu?.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  });
  $$('a', nav).forEach(a => a.addEventListener('click', () => {
    nav.classList.remove('open');
    menu?.setAttribute('aria-expanded', 'false');
  }));

  /* ---- Entrada suave ---- */
  const items = $$('.reveal');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
    }), { threshold: .12 });
    items.forEach(i => io.observe(i));
  } else items.forEach(i => i.classList.add('is-visible'));

  $$('[data-year]').forEach(el => (el.textContent = new Date().getFullYear()));

  /* ---- Visor de capturas ---- */
  const shots = $$('.shot');
  if (shots.length) {
    const dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.innerHTML = '<button class="lightbox-close" type="button">CERRAR ✕</button>' +
      '<button class="lightbox-nav prev" type="button" aria-label="Anterior">‹</button>' +
      '<div class="phone"><img alt=""></div>' +
      '<button class="lightbox-nav next" type="button" aria-label="Siguiente">›</button>';
    document.body.appendChild(dlg);
    const big = $('img', dlg);
    let idx = 0;
    const show = i => {
      idx = (i + shots.length) % shots.length;
      const src = $('img', shots[idx]);
      dlg.classList.toggle('wide', !!shots[idx].closest('.gallery-wide'));
      big.src = src.currentSrc || src.src;
      big.alt = src.alt;
    };
    shots.forEach((s, i) => s.addEventListener('click', () => { show(i); dlg.showModal(); }));
    $('.lightbox-close', dlg).addEventListener('click', () => dlg.close());
    $('.prev', dlg).addEventListener('click', () => show(idx - 1));
    $('.next', dlg).addEventListener('click', () => show(idx + 1));
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') show(idx - 1);
      if (e.key === 'ArrowRight') show(idx + 1);
    });
  }

  /* ---- Tráiler en grande ---- */
  const trailers = $$('[data-trailer]');
  if (trailers.length) {
    const dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.innerHTML = '<button class="lightbox-close" type="button">CERRAR ✕</button>' +
      '<video controls playsinline width="1280" height="720"></video>';
    document.body.appendChild(dlg);
    const video = $('video', dlg);
    trailers.forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      video.src = a.href;
      video.setAttribute('aria-label', 'Tráiler de ' + a.dataset.trailer);
      dlg.showModal();
      video.play().catch(() => {});
    }));
    $('.lightbox-close', dlg).addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    // Al cerrar se suelta el video para que no siga sonando ni descargando
    dlg.addEventListener('close', () => { video.pause(); video.removeAttribute('src'); video.load(); });
  }

  /* ---- Comentarios públicos (Supabase) ---- */
  const root = $('[data-comments]');
  if (!root) return;
  const game = root.dataset.comments;
  const list = $('.comment-list', root);
  const summary = $('.rating-summary', root);
  const form = $('form', root);
  const msg = $('.form-msg', root);
  const headers = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' };

  const starsHtml = n => '<span class="stars" aria-label="' + n + ' de 5">' +
    [1, 2, 3, 4, 5].map(i => i <= n ? '★' : '<span class="off">★</span>').join('') + '</span>';
  const fmtDate = iso => new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });

  function render(rows) {
    list.textContent = '';
    if (!rows.length) {
      const p = document.createElement('p');
      p.className = 'empty-note';
      p.textContent = 'Aún no hay comentarios. ¡Sé la primera persona en opinar!';
      list.appendChild(p);
    }
    rows.forEach(r => {
      const art = document.createElement('article');
      art.className = 'comment';
      const head = document.createElement('div');
      head.className = 'comment-head';
      const who = document.createElement('span');
      who.className = 'comment-author';
      who.textContent = r.author;
      head.appendChild(who);
      if (r.rating) { const s = document.createElement('span'); s.innerHTML = starsHtml(r.rating); head.appendChild(s); }
      const d = document.createElement('span');
      d.className = 'comment-date';
      d.textContent = fmtDate(r.created_at);
      head.appendChild(d);
      const body = document.createElement('p');
      body.className = 'comment-body';
      body.textContent = r.body;
      art.append(head, body);
      list.appendChild(art);
    });
    const rated = rows.filter(r => r.rating);
    if (rated.length) {
      const avg = rated.reduce((a, r) => a + r.rating, 0) / rated.length;
      summary.innerHTML = '<span class="rating-big">' + avg.toFixed(1) + '</span><div>' +
        starsHtml(Math.round(avg)) + '<div class="meta-line">' + rated.length + (rated.length === 1 ? ' valoración' : ' valoraciones') + '</div></div>';
    } else {
      summary.innerHTML = '<div class="meta-line">Sin valoraciones todavía</div>';
    }
  }

  async function load() {
    try {
      const url = SUPABASE_URL + '/rest/v1/comments?select=author,body,rating,created_at&game=eq.' +
        encodeURIComponent(game) + '&order=created_at.desc&limit=50';
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error(res.status);
      render(await res.json());
    } catch (e) {
      list.innerHTML = '<p class="empty-note">No pudimos cargar los comentarios ahora. Inténtalo de nuevo más tarde.</p>';
    }
  }

  /* Estrellas del formulario */
  let rating = 0;
  const starBox = $('.star-input', form);
  if (starBox) {
    for (let i = 1; i <= 5; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = '★';
      b.setAttribute('aria-label', i + (i === 1 ? ' estrella' : ' estrellas'));
      b.addEventListener('click', () => {
        rating = rating === i ? 0 : i;
        $$('button', starBox).forEach((x, k) => x.classList.toggle('on', k < rating));
      });
      starBox.appendChild(b);
    }
  }
  const bodyEl = $('textarea', form);
  const count = $('.count', form);
  bodyEl?.addEventListener('input', () => { if (count) count.textContent = bodyEl.value.length + '/500'; });

  const setMsg = (t, cls) => { msg.textContent = t; msg.className = 'form-msg ' + (cls || ''); };
  const COOLDOWN_KEY = 'ntav-last-comment';

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if ($('.hp input', form).value) return; // campo trampa para bots
    const author = form.author.value.trim();
    const body = form.body.value.trim();
    if (!author) return setMsg('Escribe tu nombre o apodo.', 'err');
    if (body.length < 3) return setMsg('Cuéntanos un poco más (mínimo 3 caracteres).', 'err');
    try {
      const last = Number(localStorage.getItem(COOLDOWN_KEY) || 0);
      if (Date.now() - last < 60000) return setMsg('Espera un minuto antes de enviar otro comentario.', 'err');
    } catch (_) { /* sin almacenamiento: se sigue */ }

    const btn = $('button[type="submit"]', form);
    btn.disabled = true;
    setMsg('Enviando…');
    try {
      const res = await fetch(SUPABASE_URL + '/rest/v1/comments', {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify({ game, author, body, rating: rating || null }),
      });
      if (!res.ok) throw new Error(res.status);
      try { localStorage.setItem(COOLDOWN_KEY, String(Date.now())); } catch (_) {}
      form.reset();
      rating = 0;
      $$('button', starBox).forEach(x => x.classList.remove('on'));
      if (count) count.textContent = '0/500';
      setMsg('¡Gracias! Tu comentario se publicará cuando lo revisemos.', 'ok');
    } catch (err) {
      setMsg('No se pudo enviar. Inténtalo de nuevo en un momento.', 'err');
    } finally {
      btn.disabled = false;
    }
  });

  load();
})();
