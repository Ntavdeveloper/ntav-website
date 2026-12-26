# ntav-website
Sitio oficial de NTAV, estudio independiente de videojuegos. HTML, CSS y JS estáticos, publicados con GitHub Pages.

## Estructura
- `index.html`: inicio (tarjetas de los siete juegos, "En camino", estudio y contacto)
- `volly.html`, `world-volley.html`, `one-more-star.html`, `neon-grind.html`, `verdant.html`, `lead-and-hex.html`, `zarpas-y-migas.html`: página de cada juego (enlace al tráiler, minidemo, explicación, capturas y APK de prueba). VOLLY y ONE MORE STAR tienen además comentarios
- `assets/video/`: solo las portadas de los tráileres (`.webp`). Los videos están en YouTube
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
Los APK de prueba están en la Release `juegos-v4` de este repo y los botones de `#descarga` apuntan a ellos: VOLLY 1.6.1, WORLD VOLLEY 2.3, ONE MORE STAR 1.0.10, NEON GRIND 0.3.0 (25 de diciembre de 2026), VERDANT 1.0.1, Lead & Hex 1.6 beta y Zarpas y Migas 1.7.0.
Para actualizar un APK: sube el nuevo archivo a la Release (o crea una nueva) y cambia el enlace en la página del juego.
Cuando el juego salga en Google Play, activa el botón "Google Play" (quita `aria-disabled` y pon el enlace de la tienda).

## Tráileres (YouTube)
El bloque `.hero-trailer` y el enlace "Tráiler" del menú de cada página llevan a YouTube. Por ahora apuntan a la página de videos del canal; al tener el enlace de cada video, se cambia en esos dos sitios de su página.

## Diseño
- El inicio usa la paleta clara del estudio; cada página de juego usa los colores de su propio juego (`body.theme-volly`, `theme-oms`, `theme-ng`, `theme-wv`, `theme-verdant`, `theme-hex`, `theme-cats`).
- El inicio sigue el tema del dispositivo (claro u oscuro) con `prefers-color-scheme`; las páginas de juego siempre son oscuras.
- Tipografía: Archivo (ancho variable) para todo y Pixelify Sans solo para ONE MORE STAR.

## Añadir un juego al inicio
Copia una de las tarjetas `.game-card` de `index.html`. La imagen de la tarjeta es 16:9 (`assets/shots/<juego>/card.webp`, tres capturas sobre el color del juego). `.games` pone dos tarjetas grandes, tres medianas y dos grandes; en celular van una por fila. Los juegos que todavía no tienen página van en "En camino" (`.next-card`): imagen, resumen y la etapa en que están.

## Página de un juego
Piezas para explicar el juego: `.features` (rasgos), `.split` (texto junto a capturas; con `gallery-wide` si son horizontales), `.facts` (lista de modos), `.roster` (nombres), `.chapters` (secuencia numerada) y `.faq`. Las capturas `.shot` de cualquiera de ellas se abren en grande.

## Minidemos
Juegos cortos hechos para la web que enseñan la mecánica de cada juego. No son recortes de los juegos reales. Cada una está en la sección `#demo` de la página de su juego.
- `base.js`: lienzo, controles (ratón, dedo, teclado), pausa, sonido y pantallas de inicio y final. Cada demo se descarga cuando su sección está cerca de la pantalla.
- `<juego>.js`: reglas y dibujo de una demo. Llama a `NTAVDemo.define(id, {...})`; `wide` y `tall` son los tamaños para ordenador y para celular. `debug()` devuelve el estado de la partida, para pruebas automáticas.
- `demos.css`: usa los colores de la página donde está.
- Los `.webp` son hojas con los dibujos originales de cada juego.

Para poner una demo en una página: `<div data-demo="volly"></div>` y los enlaces a `demos.css` y `base.js`.

## Caché
Todos los enlaces a `assets/` llevan `?v=N`. Si cambias una imagen, el CSS o el JS sin cambiar su nombre, sube ese número en todas las páginas para que los navegadores no muestren la versión vieja.

## Capturas
Se generan con los scripts de cada juego en Godot, con Xvfb (`xvfb-run -a godot --path . --rendering-driver opengl3 -s res://tools/<script>.gd -- <salida>`) y se pasan a WebP 540x960. VOLLY necesita Godot 4.6 (en 4.7 `VirtualJoystick` choca con una clase nueva del motor); ONE MORE STAR y NEON GRIND usan 4.7. NEON GRIND, WORLD VOLLEY y Zarpas y Migas se juegan en horizontal: sus capturas son 1280x720. Lead & Hex y Zarpas y Migas son juegos web y se capturan con Playwright.
