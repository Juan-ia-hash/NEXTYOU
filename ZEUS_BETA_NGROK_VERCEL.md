# Beta privada de ZEUS con Vercel y ngrok

La beta usa un **Preview protegido con Vercel Authentication**. Las personas autorizadas acceden con su cuenta de Vercel y abren Nova dentro de NextYou. El navegador recibe automáticamente una cookie de sesión para ZEUS. La función solo opera en Preview y exige el host único del despliegue indicado por Vercel. La configuración predeterminada mantiene ZEUS remoto deshabilitado.

## Qué protege cada capa

| Capa | Comportamiento |
| --- | --- |
| Vercel Deployment Protection | Controla quién puede acceder al videojuego y a sus rutas API. Autoriza únicamente las cuentas seleccionadas. |
| Función de NextYou | Requiere Preview, la URL exacta, origen del propio sitio para POST y una cookie firmada. El primer GET inicia la sesión automáticamente. |
| Puerta de ZEUS | Acepta solo estado, conversación, entrevista, recomendaciones y borrado mediante un secreto independiente entre servidores. Las rutas administrativas, Knowledge y el acceso directo a ZEUS quedan fuera. |
| Sesión y límites | La identidad anónima por navegador separa conversaciones y caduca a las ocho horas. Cada navegador recibe hasta 8 POST, 20 GET por minuto y 3 sesiones activas. Por salida de red se limitan a 16 POST y 35 GET por minuto, con un identificador HMAC de la IP de Vercel. No se envía la IP en claro a la puerta. El límite global es 30 POST, 100 GET por minuto y una inferencia simultánea. |

La cookie de NextYou separa los usos de ZEUS en navegadores distintos. La autorización de la persona corresponde a Vercel. Un mismo perfil de navegador comparte la cookie. Para cambiar de persona, usa perfiles distintos del navegador. El botón **Reiniciar entrevista** elimina la sesión remota y el perfil local correspondiente. ZEUS conserva el vencimiento de 30 minutos de inactividad. Los límites de la puerta se guardan en memoria y se reinician con el proceso.

## Configuración de Vercel

1. En el proyecto, abre **Settings → Deployment Protection** y activa **Vercel Authentication** para Preview. En **Share** del Preview concede acceso a las cuentas concretas, por ejemplo mediante solicitudes de acceso aprobadas. Evita Shareable Links, excepciones y bypass de protección para este grupo.
2. Usa la **URL HTTPS única del despliegue Preview**. Standard Protection en Hobby cubre Preview, pero deja accesible el dominio de producción. Verifica la página y `/api/nova-zeus` en una ventana privada sin iniciar sesión en Vercel y, si es posible, desde una cuenta que no tenga acceso. La función local no puede verificar la configuración del panel de Vercel.
3. Configura variables de ámbito **Preview**. Conserva `NEXTYOU_ZEUS_BETA=disabled` hasta verificar la protección y autorizar por separado la apertura del túnel. El push a `main` sigue con despliegues automáticos desactivados.

| Variable en Vercel | Cómo obtener el valor |
| --- | --- |
| `NEXTYOU_ZEUS_BETA` | `disabled` ahora. `enabled` solo en el Preview privado verificado y autorizado. |
| `ZEUS_GATEWAY_ORIGIN` | URL HTTPS que asignará ngrok, sin ruta ni barra, cuando se autorice abrir el túnel. Puede quedar sin configurar por ahora. |
| `ZEUS_GATEWAY_TOKEN` | Copiar de `.zeus-beta/access.json`. Es el mismo valor que usa la puerta en el `.env.local` de Windows. |
| `ZEUS_BETA_COOKIE_KEY` | Copiar el otro valor privado de `.zeus-beta/access.json`. Firma la cookie del navegador. |

Vercel suministra `VERCEL_ENV`, `VERCEL_URL` y `x-vercel-forwarded-for`. NextYou deriva el origen permitido de `VERCEL_URL` automáticamente. Mantén disponibles sus variables de sistema para las funciones. La clave `ZEUS_API_KEY` permanece en el equipo Windows. Los hashes de invitaciones ya no forman parte de la configuración. Si los configuraste antes en Vercel, puedes retirarlos del entorno después de migrar.

Para preparar el archivo privado en otro equipo, ejecuta `node scripts/zeus-beta-provision.mjs`. El script conserva la credencial de puerta si ya existe en `.env.local`, crea una clave de firma independiente y no imprime valores. Si la puerta no tenía credencial, copia el nuevo `ZEUS_GATEWAY_TOKEN` también al `.env.local` de Windows. El archivo es local y Git lo ignora.

## Controles y pruebas

```powershell
pwsh -NoProfile -STA -File scripts/zeus-control-center.ps1
node scripts/zeus-beta.check.mjs
$env:ZEUS_BETA_TEST_REAL = '1'
node --env-file=.env.local scripts/zeus-beta.check.mjs
```

La primera ejecución del centro se mantiene local. Tras autorización expresa, el indicador `-AllowExternal` habilita el botón de ngrok con confirmación. El túnel apunta únicamente a la puerta de enlace en `127.0.0.1:8790`. ZEUS y sus bibliotecas usan un puerto local aparte. Para las primeras pruebas usa perfiles ficticios. Cuando se habilite la conexión externa, los mensajes pasarán por Vercel y ngrok.

Las pruebas locales cubren sesión automática, orígenes, cookies alteradas y vencidas, límites aun al rotar cookies, aislamiento, SSE y borrado. La comprobación real del alcance de la protección del Preview requiere acceso a Vercel. [Vercel Authentication](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication) · [Protección por entorno](https://vercel.com/docs/deployment-protection) · [Encabezados de solicitud](https://vercel.com/docs/headers/request-headers)
