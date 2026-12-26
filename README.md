# ntav-website
Sitio oficial de NTAV, estudio independiente de videojuegos. HTML, CSS y JS estáticos, publicados con GitHub Pages.

## Estructura
- `index.html`: inicio (tarjetas de los cinco juegos con página, "En camino", estudio y contacto)
- `world-volley.html`: WORLD VOLLEY, en pruebas y sin descarga pública (capturas horizontales)
- `verdant.html`: VERDANT, en pruebas y sin descarga pública (capturas verticales)
- `neon-grind.html`: NEON GRIND, en desarrollo (capturas horizontales y APK de prueba)
- `volly.html`, `one-more-star.html`: página de cada juego (tráiler, capturas, descarga, comentarios)
- `assets/video/`: tráileres horizontales 1280x720 (`*-trailer-16x9.mp4`, H.264, `+faststart`) y su portada (`.webp`), uno por juego. Son versiones ligeras de los originales a 1080p
- `assets/site.css`, `assets/site.js`: diseño y comportamiento compartidos
- `assets/demos/`: las siete minidemos jugables (ver "Minidemos")
- `assets/logos/`: logos (SVG o webp de alta resolución)
- `assets/shots/`: capturas reales de los juegos, generadas con Godot en modo sin pantalla
- `supabase/setup.sql`: tabla de comentarios y reglas de seguridad

## Comentarios (Supabase)
Los comentarios se envían como **pendientes** y solo se muestran cuando se aprueban:
Supabase → Table Editor → `comments` → marcar `approved`.
La URL y la clave `publishable` están al inicio de `assets/site.js` (son públicas por diseño; la seguridad la dan las reglas de `setup.sql`). Nunca pongas aquí la clave `secret` ni `service_role`.

## Descargas (APK)
Los APK de prueba están en la Release `juegos-v3` de este repo (VOLLY 1.6.0, ONE MORE STAR 1.0.9 y NEON GRIND 0.3.0 del 24 de diciembre de 2026) y los botones de `#descarga` apuntan a ellos.
Para actualizar un APK: sube el nuevo archivo a la Release (o crea una nueva) y cambia el enlace en la página del juego.
Cuando el juego salga en Google Play, activa el botón "Google Play" (quita `aria-disabled` y pon el enlace de la tienda).

## Diseño
- El inicio usa la paleta clara del estudio; cada página de juego usa los colores de su propio juego (`body.theme-volly`, `theme-oms`, `theme-ng`, `theme-wv`, `theme-verdant`).
- El inicio sigue el tema del dispositivo (claro u oscuro) con `prefers-color-scheme`; las páginas de juego siempre son oscuras.
- Tipografía: Archivo (ancho variable) para todo y Pixelify Sans solo para ONE MORE STAR.

## Añadir un juego al inicio
Copia una de las tarjetas `.game-card` de `index.html`. La imagen de la tarjeta es 16:9 (`assets/shots/<juego>/card.webp`, tres capturas sobre el color del juego). `.games` pone dos tarjetas grandes arriba y tres debajo; en celular van una por fila. Los juegos que todavía no tienen página van en `.next-list` ("En camino"): imagen, resumen, lista de detalles (`.next-facts`), tráiler y la etapa en que están.

## Página de un juego
Piezas para explicar el juego: `.features` (rasgos), `.split` (texto junto a capturas; con `gallery-wide` si son horizontales), `.facts` (lista de modos), `.roster` (nombres), `.chapters` (secuencia numerada) y `.faq`. Las capturas `.shot` de cualquiera de ellas se abren en grande.

## Minidemos
Juegos cortos hechos para la web que enseñan la mecánica de cada juego. No son recortes de los juegos reales. Cinco están en la sección `#demo` de cada página; las de Lead & Hex y Zarpas y Migas se abren en una ventana desde su tarjeta de "En camino".
- `base.js`: lienzo, controles (ratón, dedo, teclado), pausa, sonido y pantallas de inicio y final. Cada demo se descarga cuando su sección está cerca de la pantalla.
- `<juego>.js`: reglas y dibujo de una demo. Llama a `NTAVDemo.define(id, {...})`; `wide` y `tall` son los tamaños para ordenador y para celular. `debug()` devuelve el estado de la partida, para pruebas automáticas.
- `demos.css`: usa los colores de la página donde está.
- Los `.webp` son hojas con los dibujos originales de cada juego.

Para poner una demo en una página: `<div data-demo="volly"></div>` y los enlaces a `demos.css` y `base.js`. Para abrirla en una ventana: un botón con `data-demo-open`, `data-demo-name` y `data-demo-theme`.

## Caché
Todos los enlaces a `assets/` llevan `?v=N`. Si cambias una imagen, el CSS o el JS sin cambiar su nombre, sube ese número en todas las páginas para que los navegadores no muestren la versión vieja.

## Capturas
Se generan con los scripts de cada juego en Godot, con Xvfb (`xvfb-run -a godot --path . --rendering-driver opengl3 -s res://tools/<script>.gd -- <salida>`) y se pasan a WebP 540x960. VOLLY necesita Godot 4.6 (en 4.7 `VirtualJoystick` choca con una clase nueva del motor); ONE MORE STAR y NEON GRIND usan 4.7. NEON GRIND se juega en horizontal: sus capturas son 1280x720.
