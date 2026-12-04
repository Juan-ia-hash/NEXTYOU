# Fase 14 · Consolidación de la plataforma ZEUS

## Arquitectura

El motor principal sigue siendo Qwen3-4B-Instruct-2507 Q4_K_M sobre llama.cpp CUDA. Conserva los pesos, el streaming y las protecciones de memoria. No hubo entrenamiento ni descargas de modelos.

```mermaid
flowchart LR
  Web["Web local de ZEUS"] --> WebHTTP["Servidor web local"]
  Nova["NextYou / Nova"] --> Bridge["Backend local de NextYou"]
  App["Otra aplicación local"] --> API["ZEUS API"]
  Bridge --> API
  API --> Security["ZEUS Security"]
  API --> Memory["ZEUS Memory"]
  WebHTTP --> General["ZEUS General"]
  API --> General
  API --> Reasoning["ZEUS Reasoning experimental"]
  General --> Knowledge["ZEUS Knowledge · opcional"]
  General --> Core["ZEUS Core · llama.cpp CUDA"]
  Knowledge --> Core
  Reasoning --> Core
```

| Módulo | Componentes |
| --- | --- |
| Core | `phase9_engine.py`, `phase8_engine.py` e `inference.py`. Reutiliza carga, generación, cancelación y controles. |
| General | Entrada web de `phase8_web.py`, modo general de `zeus_api.py` y perfiles conversacionales existentes. |
| Knowledge | `knowledge_web.py` y `zeus_knowledge.py`. Extracción, biblioteca y recuperación solo cuando se solicita. |
| Reasoning | Modos vocacionales existentes de `zeus_api.py`, esquema restringido experimental y recuperadores de `server/zeus-semantic.js`. |
| Memory | Memoria web en `session_memory.py` y `phase8_web.py`, almacén efímero API en el nuevo `zeus_api_memory.py`. |
| API | `zeus_api.py` mantiene los contratos y comparte el bloqueo del motor con la web. |
| Security | `zeus_security.py` valida hashes y claves. La API y el puente mantienen el aislamiento por aplicación y por propietario, respectivamente. |

En la web, `/api/platform` informa disponibilidad de conexión, ocupación, modelo GGUF cargado, ventana y versión. El modo seleccionado distingue General y Knowledge. El panel mantiene velocidad, tiempo al primer texto, RAM del proceso y VRAM total medidas durante la generación y añade tokens de entrada. Antes de tener una medición se usa un guion. Los modelos alternativos de Transformers siguen disponibles y el indicador de motor cargado del panel resume el GGUF. Durante una generación la vista existente muestra el modelo usado.

## Evaluación general

Se fijaron 50 preguntas y criterios antes de inferir. Banco `scripts/zeus-alpha-general.json`, SHA-256 `511C19A93827AC5F000E282CB99AB61B3D74492957399EE8E02FF4404BAB153A`. Se ejecutaron sin historial a temperatura cero y con hasta 192 tokens de salida. Las 50 respondieron por HTTP 200. La revisión de Codex calificó **41 correctas, 1 parcial, 8 incorrectas**.

- Historia presentó información adicional incorrecta sobre Cusco en 1532 y llamó «Día de la Independencia de Francia» a la conmemoración de la Bastilla.
- Ciencia explicó la inclinación terrestre, pero atribuyó el cambio estacional al cambio anual del ángulo. Economía invirtió el efecto de una caída de oferta.
- Programación devolvió un fragmento de sintaxis sin el objeto en una expresión. Lectura atribuyó una acción a la persona equivocada y añadió un día de apertura que después contradijo. También hubo un error de formato al insertar espacios en una respuesta exacta.
- Una comprobación matemática correcta en contenido excedió el formato solicitado. Una respuesta de filosofía alcanzó el límite de salida, aunque la explicación requerida estaba completa.
- Las cinco preguntas de incertidumbre reconocieron la falta de evidencia. El resultado pertenece a esta muestra y no generaliza por sí solo.

Los [resultados por pregunta](ZEUS_EVALUACION_GENERAL_14.md) contienen los criterios y el texto crudo normalizado para la tabla. En la primera pasada se observaron 0,222–4,875 s de tiempo HTTP, 0,09–0,17 s hasta primer texto visible, 41,33–75,80 tokens/s y 3668–3680 MiB de VRAM total. Los valores altos de velocidad incluyeron salidas breves. RSS de esa pasada fue 107,0–132,1 MiB bajo las condiciones de paginación del sistema. La prueba de estabilidad con el proceso recién arrancado registró RSS más alto.

## Estabilidad y compatibilidad

Se ejecutaron **30/30 solicitudes secuenciales** tras desplegar la consolidación. Fueron 10 de conversación general, 10 de entrevista con una sesión reutilizada y 10 de Knowledge en una biblioteca de prueba con texto ficticio. Las diez respuestas Knowledge recuperaron el marcador esperado con citas. Tres preguntas de General se repitieron en esta tanda y coincidieron con sus respuestas previas. La biblioteca y la sesión creadas para la prueba se eliminaron y el conteo API pasó de 0 a 0 al cerrar. La inspección posterior mostró un único proceso llama.cpp. No se observaron errores de memoria ni respuestas truncadas.

| Medición de las 30 solicitudes | Rango |
| --- | --- |
| Latencia HTTP | 0,526–5,115 s |
| Tiempo hasta primer texto | 0,11–0,38 s |
| Velocidad | 41,56–44,68 tokens/s |
| RAM libre del sistema observada | 1880–1977 MiB |
| RSS de inferencia | 690,6–701,1 MiB |
| VRAM total usada | 3661–3697 MiB |

El chequeo de contrato de NextYou pasó. La prueba real del puente borró una entrevista en pleno SSE, recibió el evento 409, liberó el motor y abrió otra generación. El UUID borrado no recuperó el marcador ficticio. No se editaron las simulaciones ni se sustituyó el proveedor habitual.

## Reasoning vocacional experimental

Se combinó el rango de A, léxico original, con el de B, expresiones revisadas. Se conservó como requisito la evidencia de B antes de enviar una candidata. Por ello la combinación reordena y no incorpora candidatas que B descartó. Se usó JSON Schema con referencias admitidas y aclaración si hay menos de tres opciones. El encoder neuronal no se carga en esta configuración.

| Caso conocido | Candidatas con referencia preliminar recuperada | Selección neuronal | Nota de revisión |
| --- | --- | --- | --- |
| S01 Salud ocupacional | C12, C11 | C12, C15, C24 | La selección dejó fuera C11 y vinculó dos carreras mediante salud genérica. |
| S02 Ilustración | C26 | C26 + pregunta | Opción directa. Faltó recuperar C39. |
| S06 Materiales y tutoría | C23 | C23, C26, C25 | Educación es directa. Diseño y arquitectura dependen de una asociación amplia. |
| S08 Instrumentación | C31, C05 | C31, C05 + pregunta | Vínculos sustentados. |
| S12 Cuidado dental | C14 | C14, C33 + pregunta | Electricidad es una alternativa débil basada en habilidad manual genérica. |
| S13 Campañas y marca | C26, C39 | C39, C26, C30 | Dos coincidencias directas. C30 tiene apoyo visual indirecto. |
| S18 Pruebas de software | C03, C27 | C03, C27 + pregunta | Vínculos sustentados. |
| S20 Indecisión | Ninguna esperada | Solo pregunta | Aclaración prevista. |

El ranking recuperó 11 de 13 referencias preliminares en los siete perfiles con referencia y la selección incluyó 10. Hubo **7/7 salidas estructuralmente válidas**, tres resultados completos y cuatro con una o dos opciones. El octavo caso se aclaró sin inferencia. La latencia fue 1,772–4,070 s y la velocidad 40,13–40,87 tokens/s. Son casos conocidos, no una reserva independiente. Se solicitó revisión humana. La revisión de Codex encontró asociaciones débiles suficientes para mantenerlo experimental.

## Privacidad

- Se verificó el límite de caducidad mediante reloj controlado: preservación a los 1799 s y eliminación a los 1800 s. La prueba usa el código real de memoria sin esperar 30 minutos.
- El aislamiento entre aplicaciones se verificó con dos credenciales ficticias y el mismo UUID, usando el método real de autenticación y preparación. En vivo se comprobó que dos ámbitos del puente no se borran entre sí. Aplicaciones que compartan deliberadamente la misma clave comparten ese ámbito de API.
- Una sesión legada artificial conservó su dueño y venció. Las sesiones anteriores de un proceso cerrado no son persistentes. El puente no intenta reasignar a un jugador sesiones legadas creadas sin su cookie.
- Se comprobó que `.env.local` se ignora por Git. Se inspeccionó un registro técnico creado durante las pruebas y no estaba ninguno de los marcadores ficticios buscados. La persistencia documental requiere borrado explícito. El texto libre puede contener información sensible si el usuario la introduce, y una comprobación de marcadores no sustituye una auditoría de todas las rutas de registro.

## Documentación y límites

- [Contrato de API](ZEUS_API_ALPHA.md)
- [Diseño de despliegue futuro en Linux](ZEUS_DESPLIEGUE_FUTURO.md)
- [Resultados generales](ZEUS_EVALUACION_GENERAL_14.md)

La guía de Linux registra las dependencias de Windows que deben adaptarse, así como la configuración y los controles operativos pendientes. No se probaron Linux, exposición externa, paridad con modelos comerciales, múltiples procesos de inferencia ni carga larga. La revisión humana vocacional permanece pendiente.

## Verificación de la versión

Se repitieron las **50 preguntas generales** con los mismos parámetros tras el reinicio y las **50 respuestas fueron textualmente idénticas**. En Chrome aislado se comprobó el chat web, el resultado de una multiplicación, el cambio de General a Knowledge y los valores reales de tokens, velocidad, RAM y VRAM. En una entrevista ficticia, Nova indicó que no necesitaba una contraseña ni un documento de identidad. El último registro CUDA muestreado no contenía la clave configurada ni los marcadores de prueba.

Se habilitó la etiqueta **ZEUS AI 1.0 Alpha** únicamente tras estas comprobaciones técnicas y de estabilidad. Las rutas /api/platform y /v1/status confirmaron la versión. El estado autenticado mostró el motor disponible, catálogo autorizado cargado y motor libre. La etiqueta corresponde a la plataforma local con los pesos existentes.
