# Felbot Guardian

Felbot Guardian agrega recuperación gradual de la conexión de WhatsApp, reintentos iniciales de MongoDB, monitoreo de memoria y cierre controlado.

## Inicio en OrbitX

- Comando de inicio recomendado: `npm start`.
- Configura el panel para reiniciar el proceso cuando termine con código distinto de cero.
- Mantén una sola instancia de Felbot por sesión de WhatsApp.
- No ejecutes `node index.js` manualmente en paralelo con el proceso iniciado por el panel.

El supervisor externo del panel es necesario para recuperar el proceso si Node.js termina o el contenedor se reinicia. Guardian no puede arrancar un contenedor que el proveedor haya apagado por completo.

## Variables opcionales

| Variable | Predeterminado | Uso |
| --- | ---: | --- |
| `GUARDIAN_CHECK_INTERVAL_MS` | `30000` | Intervalo de monitoreo. |
| `GUARDIAN_MAX_RSS_MB` | `900` | Umbral de RAM residente. |
| `GUARDIAN_RESTART_ON_MEMORY_LIMIT` | `true` | Tras 3 mediciones consecutivas sobre el umbral, solicita salida para que el panel reinicie. |
| `GUARDIAN_FORCE_GC` | `false` | Ejecuta GC si Node se inició con `--expose-gc`. |

Configura `MONGO_URI` en el apartado de variables/secretos de OrbitX. Si MongoDB está configurado pero temporalmente no responde, el arranque espera y reintenta con pausas progresivas. Mongoose administra las reconexiones posteriores a una conexión inicial exitosa.

## Comprobación

Ejecuta:

```bash
npm run check:guardian
```

Después de desplegar, revisa los logs. Debe aparecer:

```
[Felbot Guardian] Activo. Monitor cada 30000 ms; límite RAM 900 MB.
[Felbot Guardian] MongoDB conectado.
```

## Límites y seguridad

- No existe disponibilidad absoluta: WhatsApp, la red, MongoDB y OrbitX pueden sufrir interrupciones.
- Un cierre por sesión cerrada/caducada requiere volver a vincular WhatsApp; Guardian no elimina ni inventa credenciales nuevas.
- No levantes dos procesos con la misma sesión.
- Las excepciones no controladas provocan un cierre del proceso para que el supervisor externo pueda recuperarlo. Los rechazos de promesas se registran; los errores de cada comando deben manejarse en su propio flujo.
- El umbral de RAM debe ajustarse al límite real del plan de OrbitX.
