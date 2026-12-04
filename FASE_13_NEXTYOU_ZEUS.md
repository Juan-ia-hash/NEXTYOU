# Fase 13 · NextYou y ZEUS AI

El catálogo oficial de NextYou fue confirmado y autorizado por el propietario el 3 de diciembre de 2026. ZEUS se reinició con la API y las 40 fichas. La consulta autenticada devolvió HTTP 200, modelo disponible, motor libre y catálogo cargado. El primer intento de generación falló por memoria. En el reintento pasaron una conversación general por SSE, una entrevista por SSE y una recomendación de tres carreras vía NextYou.

## Arquitectura y auditoría

NextYou usa Vite, TypeScript y Phaser. La entrevista original se encuentra en `src/orientador/interview.ts`, la navegación en `app.ts` y las recomendaciones locales en `recommend.ts`. El proveedor neuronal anterior de la demo se conserva en `api/nova.js` y `server/nova-provider.js`. Rumbo conserva su propio backend y despliegue. Las recomendaciones ZEUS se abren mediante la portada y el lanzador existentes, con `missionRegistry.ts` como correspondencia de los IDs C01–C40 y `src/game/state.ts` como almacenamiento de las partidas. También se conservan las historias, mapas, avatares, música, escenas y mecánicas.

Flujo de desarrollo: navegador NextYou → middleware de Vite en `/api/nova-zeus` → ZEUS en loopback → instancia existente de Qwen. Vite sirve el frontend y el puente desde el mismo origen. El puente verifica el origen y las interfaces locales, limita el cuerpo y las esperas, y envía la clave exclusivamente desde el proceso de backend. La configuración de Vercel y Cloudflare permanece a cargo de sus servicios actuales.

El catálogo completo y los 10 perfiles ficticios se leen de los CSV canónicos en `src/orientador/data`. La exportación de 40 fichas conserva IDs y nombres. Cada descripción compacta usa las salidas laborales originales. El archivo autorizado está en `server/zeus-catalog.json`.

## Qué puede hacer Nova

- Selección explícita del motor experimental desde **Nova** o **Configuración → Abrir Nova**. El motor habitual sigue siendo la opción inicial.
- Chat general y entrevista con UUID distintos, respuestas en SSE y un solo mensaje por petición. El navegador puede cancelar y el puente aborta su solicitud a ZEUS.
- Perfil estructurado separado, con temas desconocidos, omitidos, confirmados o corregidos. Se guardan los aportes seleccionados por el jugador. Al cumplirse 30 minutos sin actividad, se abre otra sesión con el perfil confirmado. ZEUS también puede perder memoria al reiniciar y su API actual no indica cuándo recrea una sesión.
- Reinicio de entrevista con borrado del perfil local y desvinculación del UUID. La API de ZEUS carece de una ruta de borrado inmediato. Conserva temporalmente la sesión previa en RAM hasta la caducidad o el reinicio del servidor.
- Tres recomendaciones distintas y sin streaming. El puente envía solo el perfil confirmado en una petición nueva para excluir turnos omitidos, corregidos y conversaciones pasadas. El modelo debe indicar un dato confirmado por índice y una actividad textual de la ficha. Se validan ID, nombre, actividad y referencia. La pertinencia del vínculo requiere evaluación semántica con ZEUS real.
- Las tarjetas muestran la profesión, descripción, motivo y áreas de aprendizaje del catálogo. **Explorar profesión** abre la simulación original. El catálogo general permite elegir cualquiera de las 40.
- Mensajes para autenticación, ocupación, catálogo faltante, salida inválida, desconexión, tiempo de espera y memoria insuficiente. Si se interrumpe un flujo iniciado, Nova muestra el fallo de transmisión. El juego sigue disponible cuando ZEUS falla.

## Arranque local

1. En ZEUS, configura una clave local con el procedimiento de `FASE_12_ZEUS_API.md`. El archivo `private/zeus-api.keys` contiene el hash. Guarda la clave original exclusivamente en `.env.local` de NextYou. El archivo está excluido de Git.

   ```dotenv
   ZEUS_API_URL=http://127.0.0.1:8789
   ZEUS_API_KEY=
   ZEUS_MODEL=gguf:Qwen3-4B-Instruct-2507-Q4_K_M
   ```

2. Coordina el reinicio de ZEUS para cargar la configuración. El servidor actual ya se reinició con esta configuración. Desde la raíz de ZEUS, usa el intérprete verificado con `--help`:

   ```powershell
   .\.venv-qlora\Scripts\python.exe scripts\phase8_web.py --phase9 --api-keys private\zeus-api.keys --nextyou-catalog "..\..\simulador\server\zeus-catalog.json"
   ```

3. En otra terminal, desde NextYou:

   ```powershell
   npm.cmd run dev -- --host 127.0.0.1
   ```

   Abre la URL local indicada por Vite y selecciona **Nova → ZEUS AI · Experimental**. Comprueba que aparezca «ZEUS conectado. Catálogo disponible.». El puente local rechaza conexiones desde otros dispositivos. La revisión visual de un teléfono puede hacerse con un viewport móvil en el navegador de la misma computadora.

## Pruebas y mediciones

| Comprobación ejecutada | Resultado |
| --- | --- |
| Conexión directa con ZEUS en loopback | Antes del reinicio devolvió HTTP 404. Después del reinicio, la solicitud autenticada devolvió HTTP 200, ready=true, busy=false y nextyou_catalog_ready=true para gguf:Qwen3-4B-Instruct-2507-Q4_K_M. |
| Inferencia real a través de Vite | El chat general inició SSE y ZEUS devolvió un evento de memoria insuficiente antes de generar texto. Se detuvieron las pruebas de inferencia. Después del fallo había 872 MiB de RAM libre y NVIDIA informó 4974 MiB de VRAM libre. |
| Reintento con modelo real | Con 1974 MiB de RAM libre al inicio, la conversación general y la entrevista terminaron por SSE con HTTP 200 y finish_reason=stop. Tras ajustar el formato, el puente devolvió HTTP 200 con C01 Ingeniería de Sistemas, C27 Desarrollo de Software y C30 Diseño y Desarrollo Web para un perfil ficticio. |
| Medición del diagnóstico de recomendación | ZEUS reportó 1787 tokens de entrada, 83 generados, 1,609 s al primer texto, 32,95 tokens/s, 694,3 MiB de RSS del motor y 3967 MiB de VRAM total usada. La medición corresponde a una consulta directa de diagnóstico. |
| Vite por HTTP local | La página respondió 200. El puente devolvió 503 explicando la falta de clave. Un POST de origen cruzado recibió 403. |
| `npm.cmd run build` | TypeScript y Vite correctos. Vite emitió la advertencia de tamaños de chunks. |
| `npm.cmd test` | Pasó la suite existente. Verificó las 40 carreras, historias, cargas diferidas y espacios de guardado aislados. |
| `node scripts/zeus.check.mjs` | Pasó con transporte de prueba. Incluye SSE dividido por byte con CRLF y UTF-8, cierre incompleto, error de VRAM, cancelación propagada, sesión por ID, turnos ambiguos o corregidos, ocupación, desconexión, catálogo ausente, IDs ajenos, duplicados, evidencia inválida y procesamiento de los 10 perfiles ficticios. |
| Tokenizador oficial Qwen y plantilla de ZEUS | Con las 40 fichas, las instrucciones y 384 tokens reservados, P01–P10 ocuparon 2211–2219 de 4096 tokens. Diez campos largos con símbolos y emoji ocuparon 3056. La medición usa el tokenizador local de Qwen y la plantilla oficial, sin cargar pesos. Queda comprobar la paridad con `/tokenize` de llama.cpp en la ejecución real. |
| Claves en cliente | `.env.local` está ignorado. La búsqueda en `dist` de `ZEUS_API_KEY` y `zeus-api.keys` no halló coincidencias. |
| Recursos del sistema | Una muestra sin prueba de inferencia de la fase registró 7883 MiB de RAM visibles, 1706 MiB libres y 3723 de 6144 MiB de VRAM ocupados. Son cifras globales. Las cifras corresponden a una muestra distinta a la consulta directa de diagnóstico. |

Repetir la medición de contexto desde NextYou con el entorno de ZEUS:

```powershell
$zeus = '..\AsistenteIA - copia\ZEUS-LLM'
& "$zeus\.venv-qlora\Scripts\python.exe" -B scripts/zeus-context.py $zeus
```

Cuando haya memoria disponible, ejecutar de forma secuencial un flujo SSE interrumpido y una consulta de estado hasta observar que termina la ocupación. Después, probar entrevistas y recomendaciones con P01–P10, incluyendo cambios de opinión, suficiencia, entrevistas largas, aislamiento real y comandos que intenten cambiar el catálogo. Evaluar la naturalidad, la pertinencia de cada vínculo y la autonomía del jugador. Probar los botones de lanzamiento y recorrer la interfaz con teclado y un viewport móvil. Registrar la memoria de cada proceso, el uso total de RAM y VRAM, los tiempos al primer texto y la velocidad. La validación estructural de esta fase no mide esos aspectos.

## Archivos de la Fase 13

| Archivo | Cambio |
| --- | --- |
| `vite.config.mjs`, `.env.example` | Puente local y configuración de backend. |
| `server/zeus-provider.js` | Adaptador ZEUS, validación de solicitudes y opciones, errores y cancelación. |
| `server/zeus-catalog.json`, `scripts/zeus-catalog.mjs` | Exportación autorizada y regenerador desde los CSV. |
| `src/orientador/app.ts`, `src/orientador/progress.ts` | Entrada desde Nova, navegación hacia las misiones y perfil ZEUS opcional en el guardado existente. |
| `src/orientador/zeusUi.ts`, `src/orientador/zeusStream.ts` | Interfaz experimental, sesiones y lectura SSE fragmentada. |
| `scripts/zeus.check.mjs`, `scripts/zeus-context.py` | Pruebas del contrato y auditoría local del presupuesto de tokens. |
| `FASE_13_NEXTYOU_ZEUS.md` | Informe de configuración, pruebas y pendientes. |
