# Beta privada de ZEUS · NextYou, Vercel y ngrok

La preparación y las pruebas de esta fase se ejecutan en loopback. La puerta admite una generación a la vez y conserva el motor habitual de Nova, el acceso al catálogo y el funcionamiento de las 40 simulaciones. El túnel y el despliegue de Vercel requieren autorización antes de habilitarse.

## Topología

```mermaid
flowchart LR
  Browser["Navegador de NextYou"] -->|HTTPS y cookie de beta| Vercel["Vercel · /api/nova-zeus"]
  Vercel -->|HTTPS y credencial entre servidores| Ngrok["ngrok · endpoint por autorizar"]
  Ngrok --> Gateway["Puerta autenticada · 127.0.0.1:8790"]
  Gateway --> ZEUS["ZEUS · 127.0.0.1:8789"]
```

ngrok solo debe apuntar al puerto **8790**. La puerta admite `GET /beta/nova` para estado y `POST /beta/nova` para conversación, entrevista, recomendaciones o borrado. Rechaza otras rutas, métodos, orígenes de navegador y opciones ajenas al contrato. La web de ZEUS, el acceso directo a `/v1`, el modo semántico experimental y Knowledge permanecen fuera de la puerta. El puente local de Vite conserva su ruta y su ámbito de sesión.

La función de Vercel confirma el origen HTTPS de NextYou y exige una invitación privada. Cada una habilita uno de diez cupos. El código se verifica por SHA-256 y la función entrega una cookie firmada, HttpOnly, Secure y SameSite Strict, con vencimiento de ocho horas. El navegador conserva el perfil de la beta por sesión de acceso y por pestaña. El cupo determina un ámbito de sesión remoto que el navegador no puede elegir. Entrega una invitación por persona. Si una invitación se comparte, quienes la poseen usan el mismo cupo. Quitar su hash de Vercel e implementar esa configuración invalida la invitación y las cookies asociadas. Cambiar la clave de firma invalida todas las cookies. El cierre de acceso limpia el perfil temporal de la pestaña. El botón **Reiniciar entrevista** pide además el borrado remoto. ZEUS caduca sus sesiones por inactividad en 30 minutos.

La puerta aplica una generación simultánea global de beta y hasta tres sesiones activas por cupo. Los conteos se mantienen en la instancia local y se reinician si se reinicia la puerta. Cada cupo tiene 8 POST y 20 GET por minuto. El máximo global es 30 POST y 100 GET por minuto en esa instancia. La cuota cuenta intentos y el borrado también es un POST. Ante 429, espera y reintenta de forma manual. Se admiten hasta 4 cuerpos en lectura simultánea y un máximo de 8192 bytes por solicitud. SSE se transmite sin almacenar la respuesta completa en Vercel. La cancelación del navegador se propaga por el proxy. La Vercel Function se configura con un presupuesto de 100 segundos, con un máximo de 95 segundos hacia la puerta. Confirma que el proyecto admite esa duración antes de desplegar.

Para la primera beta, usa perfiles ficticios y evita enviar contraseñas, documentos de identidad u otros datos personales. En el futuro recorrido remoto los datos pasarán por Vercel y ngrok. Desactivar el inspector local de ngrok evita capturas en ese inspector, pero no convierte la conexión en un circuito exclusivamente local.

## Variables

El paquete local `.zeus-beta/provision.json` contiene los diez códigos y el material de configuración. Está excluido de Git. Distribuye a cada participante únicamente su propio código por un canal privado después de autorizar la beta. No compartas el paquete completo. La puerta local ya puede usar su credencial desde `.env.local`.

| Variable | Local | Vercel |
| --- | --- | --- |
| `ZEUS_API_KEY` | Clave de ZEUS que ya está configurada | No se usa |
| `ZEUS_API_URL` | `http://127.0.0.1:8789` | No se usa |
| `ZEUS_GATEWAY_TOKEN` | Copia privada del paquete | Mismo valor, variable sensible |
| `ZEUS_BETA_COOKIE_KEY` | Material en el paquete privado | Valor del paquete, variable sensible |
| `ZEUS_BETA_INVITE_HASHES` | Material en el paquete privado | Objeto JSON de hashes como una sola cadena |
| `NEXTYOU_BETA_ORIGIN` | No se usa | Origen exacto HTTPS de NextYou, sin barra final |
| `ZEUS_GATEWAY_ORIGIN` | No se usa | Origen HTTPS asignado por ngrok, sin ruta ni barra final |
| `NEXTYOU_ZEUS_BETA` | La ruta Vite se mantiene local | Usar `disabled` u omitir hasta autorizar; `enabled` para la beta aprobada |

Coloca las variables solo en el entorno de despliegue privado previsto. La autenticación cubre el acceso a **ZEUS**. Si se quiere que toda la página NextYou sea privada, restringir además el acceso al despliegue de Vercel antes de invitar y verificarlo desde una sesión no autorizada. No usar prefijos para variables de frontend.

## ZEUS Control Center

Aplicación de escritorio WinForms para PowerShell 7. Desde la raíz de NextYou:

```powershell
pwsh -NoProfile -STA -File scripts/zeus-control-center.ps1
```

Incluye botones para ZEUS, la puerta y ngrok. Muestra el estado del servidor, modelo cargado, RAM física, VRAM total y el estado del túnel desde el agente local. Iniciar ZEUS desde la ventana conserva el catálogo autorizado. Los botones de detener solo controlan procesos que inició la misma ventana. El servidor ZEUS preexistente se detecta y no se toma su control. La casilla de Windows registra el centro para el usuario actual, sin iniciar el túnel. Puede desactivarse desde la misma casilla.

El botón de iniciar ngrok permanece bloqueado en la apertura normal. Tras autorización expresa, la opción `-AllowExternal` lo habilita con un cuadro de confirmación adicional. El comando configurado apunta exclusivamente a `http://127.0.0.1:8790` con inspección desactivada. Antes de habilitarlo, verificar que la interfaz de agente 4040 siga en loopback. Si el enlace gestionado cambia, actualizar el origen privado de Vercel antes de abrir acceso. Detener ngrok corta el paso externo sin detener el juego local.

## Pruebas locales

```powershell
node scripts/zeus-beta.check.mjs
$env:ZEUS_BETA_TEST_REAL = '1'
node --env-file=.env.local scripts/zeus-beta.check.mjs
pwsh -NoProfile -File scripts/zeus-control-center.ps1 -CheckOnly
```

La segunda prueba usa ZEUS real con solicitudes ficticias y credenciales de prueba generadas en memoria. El simulador usa dos servidores locales para comprobar el contrato de la función y de la puerta. Un resultado local no verifica los tiempos, el manejo de streaming ni la autorización del despliegue real de Vercel y ngrok. Tras autorización, verificar primero con un solo cupo y luego habilitar los restantes.

Referencias: [CLI de ngrok](https://ngrok.com/docs/gateway/agent/cli), [API local del agente ngrok](https://ngrok.com/docs/gateway/agent/api) y [streaming en Vercel](https://vercel.com/docs/functions/streaming-functions).


### Resultados de esta fase

- Pasaron las pruebas locales de rutas bloqueadas, autenticación, origen cruzado, cookie alterada, vencimiento, cuota, máximo de sesiones y una generación simultánea.
- Con ZEUS real pasaron conversación por SSE, recomendaciones válidas y borrado aislado entre dos cupos ficticios. La función de Vercel y la puerta se ejecutaron como servidores locales para esas pruebas.
- ZEUS Control Center detectó el servidor y la puerta reales y mostró RAM y VRAM. Su ventana se abrió y cerró en una prueba de interfaz sin iniciar servicios. La casilla de inicio automático quedó inactiva y el túnel, apagado.
- Pasó la suite de NextYou, incluidas las 40 simulaciones y los espacios de guardado. Vite compiló con la advertencia de tamaño de bundles.
- Sigue pendiente la comprobación de la cadena externa real con un cupo autorizado, así como la distribución de invitaciones.
