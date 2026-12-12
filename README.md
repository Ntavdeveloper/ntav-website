# ntav-website
Sitio oficial de NTAV, estudio independiente de videojuegos. HTML, CSS y JS estáticos, publicados con GitHub Pages.

## Estructura
- `index.html`: inicio (juegos, Próximamente, estudio, contacto)
- `volly.html`, `one-more-star.html`: página de cada juego (capturas, descarga, comentarios)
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

## Añadir un proyecto a "Próximamente"
Edita las tarjetas `.soon-card` de `index.html`.
