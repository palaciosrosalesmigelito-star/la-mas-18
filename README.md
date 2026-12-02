# AFTERDARK — Galería +18

Starter de una galería de fotografías para personas adultas, con cuentas, subida de imágenes y moderación previa.

## Requisitos
- Node.js 20 o superior
- npm
- Windows 10/11, macOS o Linux

## Instalación
1. Descomprime el proyecto.
2. Abre una terminal dentro de la carpeta.
3. Ejecuta `npm install`.
4. Copia `.env.example` a `.env`.
5. Cambia `SESSION_SECRET` por una clave larga y aleatoria y configura `ADMIN_EMAIL`.
6. Ejecuta `npm start` y abre http://localhost:3000.

## Funciones
- Registro e inicio de sesión con contraseñas cifradas.
- Sesiones de usuario.
- Galería pública de imágenes aprobadas y buscador.
- Carga de JPG, PNG y WEBP de hasta 8 MB.
- Revisión manual de publicaciones.
- Base de datos SQLite local.

## Antes de publicar en Internet
Este proyecto es una base educativa/MVP, no una plataforma lista para producción. Implementa verificación de edad real, términos, política de privacidad, reglas de consentimiento y proceso de denuncia/retiro. Verifica identidad, mayoría de edad y autorización documentada de cada persona que aparezca. No permitas contenido de menores, no consentido, filtrado o tomado sin permiso. Añade protección CSRF, limitación de intentos, almacenamiento privado, análisis antivirus, eliminación de metadatos EXIF, copias de seguridad, HTTPS y sesiones persistentes. Consulta asesoría legal sobre privacidad, protección de datos y derechos de imagen.

## Nota
No incluye pagos ni suscripciones reales. No uses fotos de otras personas sin autorización expresa.
