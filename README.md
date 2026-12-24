# ntav-website
Sitio oficial de NTAV, estudio independiente de videojuegos. HTML, CSS y JS estáticos, publicados con GitHub Pages.

## Estructura
- `index.html`: inicio (tarjetas de los tres juegos, estudio y contacto)
- `world-volley.html`: WORLD VOLLEY, en pruebas y sin descarga pública (capturas horizontales)
- `neon-grind.html`: NEON GRIND, en desarrollo (capturas horizontales y APK de prueba)
- `volly.html`, `one-more-star.html`: página de cada juego (tráiler, capturas, descarga, comentarios)
- `assets/video/`: tráileres horizontales 1280x720 (`*-16x9.mp4`, H.264, `+faststart`) y su portada (`*-16x9.webp`). Se arman a partir del tráiler vertical: fondo desenfocado, el video en un marco de teléfono a la derecha y el logo a la izquierda
- `assets/site.css`, `assets/site.js`: diseño y comportamiento compartidos
- `assets/logos/`: logos (SVG o webp de alta resolución)
- `assets/shots/`: capturas reales de los juegos, generadas con Godot en modo sin pantalla
- `supabase/setup.sql`: tabla de comentarios y reglas de seguridad

## Comentarios (Supabase)
Los comentarios se envían como **pendientes** y solo se muestran cuando se aprueban:
Supabase → Table Editor → `comments` → marcar `approved`.
La URL y la clave `publishable` están al inicio de `assets/site.js` (son públicas por diseño; la seguridad la dan las reglas de `setup.sql`). Nunca pongas aquí la clave `secret` ni `service_role`.

## Descargas (APK)
Los APK de prueba están en la Release `juegos-v2` de este repo (VOLLY 1.2.0, ONE MORE STAR 1.0.8 y NEON GRIND 0.3.0; se compilan con el flujo `apk-debug.yml` de cada juego) y los botones de `#descarga` apuntan a ellos.
Para actualizar un APK: sube el nuevo archivo a la Release (o crea `juegos-v2`) y cambia el enlace en la página del juego.
Cuando el juego salga en Google Play, activa el botón "Google Play" (quita `aria-disabled` y pon el enlace de la tienda).

## Diseño
- El inicio usa la paleta clara del estudio; cada página de juego usa los colores de su propio juego (`body.theme-volly`, `body.theme-oms`).
- El inicio sigue el tema del dispositivo (claro u oscuro) con `prefers-color-scheme`; las páginas de juego siempre son oscuras.
- Tipografía: Archivo (ancho variable) para todo y Pixelify Sans solo para ONE MORE STAR.

## Añadir un juego al inicio
Copia una de las tarjetas `.game-card` de `index.html`. La imagen de la tarjeta es 16:9 (`assets/shots/<juego>/card.webp`, tres capturas sobre el color del juego). `.games` es una rejilla de 2 columnas. Los juegos que todavía no tienen página van en `.next-list` ("En camino"): imagen, dos frases y la etapa en que están.

## Caché
Todos los enlaces a `assets/` llevan `?v=N`. Si cambias una imagen, el CSS o el JS sin cambiar su nombre, sube ese número en todas las páginas para que los navegadores no muestren la versión vieja.

## Capturas
Se generan con los scripts de cada juego en Godot, con Xvfb (`xvfb-run -a godot --path . --rendering-driver opengl3 -s res://tools/<script>.gd -- <salida>`) y se pasan a WebP 540x960. VOLLY necesita Godot 4.6 (en 4.7 `VirtualJoystick` choca con una clase nueva del motor); ONE MORE STAR y NEON GRIND usan 4.7. NEON GRIND se juega en horizontal: sus capturas son 1280x720.
