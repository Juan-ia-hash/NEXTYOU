# ZEUS en NextYou Production con Vercel y ngrok

NextYou se prepara para su **dominio público de Production**. Los visitantes no necesitan una cuenta de Vercel ni un código en el juego. El asistente remoto está apagado por defecto. Cuando se autorice y habilite, cualquier visitante del dominio configurado podrá usar ZEUS dentro de las cuotas. Las simulaciones y el motor habitual de Nova siguen disponibles independientemente de ZEUS.

## Cómo se controla el acceso

- **Vercel → puerta local.** La función solo opera en `VERCEL_ENV=production` y acepta el host HTTPS exacto configurado. Exige el mismo origen para POST. Vercel usa una credencial privada entre servidores para hablar con la puerta, que escucha en `127.0.0.1:8790`. ngrok debe apuntar únicamente a ese puerto. La API directa de ZEUS, sus bibliotecas y la interfaz administrativa quedan fuera de la puerta.
- **Navegador.** El primer GET de estado emite una cookie anónima firmada, Secure, HttpOnly y SameSite Strict. Caduca a las ocho horas. Identifica un navegador, no una cuenta personal. El perfil de la beta queda separado por sesión y pestaña. Si varias personas comparten un perfil de navegador, deben usar perfiles distintos para aislar sus conversaciones. **Reiniciar entrevista** borra el perfil y la sesión correspondiente. ZEUS conserva su TTL de 30 minutos.
- **Cuotas por minuto.** Cada navegador puede hacer 8 POST y 20 GET, con un máximo de 3 sesiones activas. Por salida de red se admiten 16 POST y 35 GET. Vercel proporciona la IP y la función envía solo su HMAC a la puerta. El máximo global es 30 POST y 100 GET por minuto. La puerta admite una sola inferencia simultánea y un máximo de 8192 bytes por solicitud.
- **Presupuesto diario global.** La puerta de Windows admite por defecto **120 intentos de generación por día UTC**. Cada conversación, entrevista o recomendación admitida reserva una unidad antes de llegar a ZEUS. Las cancelaciones y los fallos no devuelven esa unidad. Estado y borrado permanecen disponibles dentro de sus límites normales. Si se agota el presupuesto, devuelve 429 y el tiempo hasta el siguiente día UTC. El contador solo guarda día y cantidad en `.zeus-beta/daily-usage.json`. Se conserva al reiniciar la puerta y falla de forma cerrada si no se puede leer o escribir.
- **Control operativo.** Desde ZEUS Control Center se puede detener el túnel o la puerta para cortar el acceso, sin esperar un despliegue. La variable de Vercel deshabilita la función en el siguiente despliegue con esa configuración. El push a `main` no lanza un despliegue automático.

## Variables definitivas de Vercel

Configura las variables en **Settings → Environment Variables → Production**. Vercel proporciona `VERCEL_ENV` y el encabezado `x-vercel-forwarded-for`.

| Variable | Valor |
| --- | --- |
| `NEXTYOU_ZEUS_BETA` | `disabled` por ahora. Usar `enabled` únicamente en el despliegue autorizado. |
| `NEXTYOU_PRODUCTION_ORIGIN` | URL HTTPS exacta de producción, sin ruta ni barra final. Ejemplo `https://nextyou.vercel.app`. Usa el dominio real que muestra el proyecto. |
| `ZEUS_GATEWAY_TOKEN` | Variable sensible. Copia su valor de `.zeus-beta/access.json`. Debe coincidir con el de la puerta Windows. |
| `ZEUS_BETA_COOKIE_KEY` | Variable sensible. Copia su valor distinto del mismo archivo privado. |
| `ZEUS_GATEWAY_ORIGIN` | URL HTTPS asignada por ngrok, sin ruta ni barra final. Puede quedar sin configurar hasta autorizar el túnel. |

En Windows, deja `ZEUS_API_KEY` y `ZEUS_GATEWAY_TOKEN` en `.env.local`. Ajusta allí `ZEUS_DAILY_GENERATION_LIMIT` si quieres otro máximo entre 1 y 500. Esta variable es local y se aplica al reiniciar la puerta. Si falta el archivo de valores privados, `node scripts/zeus-beta-provision.mjs` lo prepara sin mostrar valores. El material privado y el contador se ignoran en Git. Los hashes de invitaciones y las variables del Preview anterior ya no son necesarios.

## Pruebas y operación

```powershell
pwsh -NoProfile -STA -File scripts/zeus-control-center.ps1
node scripts/zeus-beta.check.mjs
$env:ZEUS_BETA_TEST_REAL = '1'
node --env-file=.env.local scripts/zeus-beta.check.mjs
```

El centro se abre en modo local. El indicador `-AllowExternal` solo corresponde a un arranque autorizado y el botón todavía pide confirmación. Las pruebas locales emulan la función de Vercel y el host de producción. Comprueban, entre otros casos, el rechazo de Preview, dominio incorrecto, cookies alteradas, rotación de cookies, agotamiento diario, persistencia, SSE, recomendaciones y borrado. Falta probar la conexión externa una vez autorizada. Para las primeras pruebas, usa perfiles ficticios. Los mensajes remotos pasarían por Vercel y ngrok.

[Vercel · Entornos y variables](https://vercel.com/docs/environment-variables) · [Vercel · Encabezados de solicitud](https://vercel.com/docs/headers/request-headers)
