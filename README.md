# ntav-website
Sitio oficial de NTAV, estudio independiente de videojuegos. HTML, CSS y JS estáticos, publicados con GitHub Pages.

## Estructura
- `index.html`: inicio (los dos juegos, NEON GRIND en desarrollo sin imágenes, estudio, contacto)
- `volly.html`, `one-more-star.html`: página de cada juego (tráiler, capturas, descarga, comentarios)
- `assets/video/`: tráileres (MP4 720x1280, H.264, `+faststart`) y su imagen de portada
- `assets/site.css`, `assets/site.js`: diseño y comportamiento compartidos
- `assets/logos/`: logos (SVG o webp de alta resolución)
- `assets/shots/`: capturas reales de los juegos, generadas con Godot en modo sin pantalla
- `supabase/setup.sql`: tabla de comentarios y reglas de seguridad

## Comentarios (Supabase)
Los comentarios se envían como **pendientes** y solo se muestran cuando se aprueban:
Supabase → Table Editor → `comments` → marcar `approved`.
La URL y la clave `publishable` están al inicio de `assets/site.js` (son públicas por diseño; la seguridad la dan las reglas de `setup.sql`). Nunca pongas aquí la clave `secret` ni `service_role`.

## Descargas (APK)
Los APK de prueba están en la Release `juegos-v1` de este repo y los botones de `#descarga` apuntan a ellos.
Para actualizar un APK: sube el nuevo archivo a la Release (o crea `juegos-v2`) y cambia el enlace en la página del juego.
Cuando el juego salga en Google Play, activa el botón "Google Play" (quita `aria-disabled` y pon el enlace de la tienda).

## Diseño
- El inicio usa la paleta clara del estudio; cada página de juego usa los colores de su propio juego (`body.theme-volly`, `body.theme-oms`).
- El inicio sigue el tema del dispositivo (claro u oscuro) con `prefers-color-scheme`; las páginas de juego siempre son oscuras.
- Tipografía: Archivo (ancho variable) para todo y Pixelify Sans solo para ONE MORE STAR.

## Añadir un juego al inicio
Copia uno de los enlaces `.world` de `index.html` (con su logo y dos capturas) y ajusta `.shelf` en `site.css` si pasan a ser tres columnas. NEON GRIND está en el bloque `.neon` (solo texto mientras está en desarrollo).

## Capturas
Se generan con los scripts de cada juego en Godot, con Xvfb (`xvfb-run -a godot --path . --rendering-driver opengl3 -s res://tools/<script>.gd -- <salida>`) y se pasan a WebP 540x960. VOLLY necesita Godot 4.6 (en 4.7 `VirtualJoystick` choca con una clase nueva del motor); ONE MORE STAR usa 4.7.
