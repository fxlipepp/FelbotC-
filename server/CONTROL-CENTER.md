# Felbot Control Center PRO

El panel es independiente del bot de WhatsApp. No usa ni modifica Baileys, las sesiones de WhatsApp ni la conexión de MongoDB del bot.

## Activación en OrbitX

En las variables de entorno del servidor configura:

- `FELBOT_ADMIN_USER`: usuario de acceso. Si se omite, el valor predeterminado es `fxlipe`.
- `FELBOT_ADMIN_PASSWORD`: contraseña larga, única y aleatoria. Es obligatoria; sin ella el inicio de sesión permanece deshabilitado.

Usa una contraseña de al menos 20 caracteres. Guárdala únicamente en el gestor de variables/secretos de OrbitX. No la escribas en el código, en este archivo ni en GitHub.

Después de guardar las variables, reinicia el servidor web y abre:

`https://fxlbot.skyultraweb.com/admin`

## Funciones

- Estadísticas privadas: visitas, visitantes únicos mediante identificador aleatorio, visitas de hoy/mes, actividad reciente, dispositivos y dominios de referencia.
- Gráfica diaria de los últimos 30 días.
- Anuncios que se pueden publicar, ocultar y eliminar.
- Galería de flyers: subir PNG/JPG/WEBP/GIF de hasta 4 MB, mostrar, ocultar o eliminar.
- Modo mantenimiento exclusivo de la web. El panel sigue accesible y el bot de WhatsApp no se apaga.
- Alertas internas por picos de visitas y cambios de mantenimiento.

## Datos y privacidad

Los datos del panel se guardan en `server/data/control-center.json`; los flyers subidos se guardan en `server/public/flyers/`. Para conservar estadísticas y archivos entre recreaciones del contenedor, OrbitX debe conservar esos directorios en almacenamiento persistente o respaldarlos antes de redeploy.

El contador comienza desde el despliegue de esta versión; no puede recuperar visitas anteriores. Se guarda un hash del identificador aleatorio del navegador, no la IP del visitante. Los datos de país no se recopilan. Las estadísticas reflejan visitas a la página principal (`/`).

Las sesiones administrativas duran hasta 8 horas y se guardan en memoria: al reiniciar el proceso, el administrador deberá iniciar sesión otra vez. Los intentos fallidos se limitan temporalmente.

## Importante

El panel administra únicamente el sitio web. No ofrece controles para detener, reiniciar ni modificar el bot de WhatsApp.
