# AFTERDARK — Galería +18

Aplicación web de demostración para compartir imágenes, GIF, videos, audios y documentos, con registro, inicio de sesión y moderación previa.

## Requisitos
- Node.js 20 o superior.
- npm.
- Para Render: configurar variables de entorno y un disco persistente para conservar base de datos y archivos.

## Ejecutar localmente
1. Clona o descarga el repositorio.
2. En la carpeta del proyecto ejecuta `npm install`.
3. Copia `.env.example` a `.env`.
4. Configura `SESSION_SECRET` con una clave larga y aleatoria.
5. Configura `ADMIN_EMAIL` con el correo que tendrá permisos de moderación.
6. Ejecuta `npm start` y abre `http://localhost:3000`.

## Registro
- Nombre público, correo válido, contraseña no vacía y confirmación de mayoría de edad.
- No hay una longitud mínima impuesta a la contraseña.
- La contraseña se almacena con hash bcrypt; nunca se guarda en texto plano.
- La casilla de edad es una declaración del usuario, no una verificación legal de identidad o edad.

## Archivos admitidos
JPG, JPEG, PNG, WEBP, GIF animado, MP4, WEBM, MOV, MP3, WAV, OGG, PDF, DOC, DOCX, TXT y ZIP. Tamaño máximo: 25 MB por archivo. Las imágenes, GIF, videos y audios compatibles tienen vista previa; los documentos y ZIP se descargan. Las publicaciones nuevas quedan pendientes hasta que el administrador las apruebe.

## Despliegue en Render
- Conecta este repositorio y usa `npm install` como Build Command y `npm start` como Start Command.
- Define `NODE_ENV=production`, `SESSION_SECRET` (valor aleatorio fuerte) y `ADMIN_EMAIL`.
- Añade un Persistent Disk y configura `DATA_DIR=/var/data` con el punto de montaje del disco en `/var/data`. Sin disco persistente, los archivos y la base SQLite pueden perderse al reiniciar o desplegar.
- Después de cada cambio, espera a que el despliegue figure como **Live** antes de probar la web.
- La ruta `/api/health` devuelve el estado básico del servidor.

## Seguridad y uso responsable
Esta es una base educativa/MVP, no una plataforma lista para producción. Antes de publicarla, incorpora verificación de edad robusta, protección CSRF, limitación de intentos, almacenamiento privado, validación real del contenido de los archivos, análisis antivirus, proceso de denuncia y retiro, copias de seguridad y revisión legal. Publica únicamente material propio o autorizado. No permitas contenido de menores, no consentido, filtrado ni obtenido sin permiso.
