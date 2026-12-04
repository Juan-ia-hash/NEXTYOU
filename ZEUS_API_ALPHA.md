# API local de ZEUS

El servidor escucha en `127.0.0.1:8789`. El cliente de aplicación se autentica en las rutas `/v1/` con `Authorization: Bearer <clave>`. ZEUS almacena solo las huellas SHA-256 en `private/zeus-api.keys`. Asigna una clave diferente a cada aplicación. En NextYou la clave se mantiene en `.env.local` y la usa únicamente el backend.

| Ruta | Uso |
| --- | --- |
| `GET /v1/status` | Disponibilidad del modelo, ocupación del motor, catálogo, versión y número de sesiones para la clave autenticada. |
| `POST /v1/chat/completions` | Generación con mensajes JSON. Admite respuesta completa o SSE según el modo. |
| `DELETE /v1/sessions/{session_id}` | Elimina la sesión de la aplicación autenticada e invalida una generación en curso. Idempotente. |
| `GET /api/platform` | Panel de la web local. Devuelve versión, modelo GGUF cargado, contexto y estado del motor. |

El modo predeterminado es `general`. Knowledge se activa con `knowledge: true` y el identificador opcional de una biblioteca local. Las consultas Knowledge usan la pregunta presente y los fragmentos recuperados. Los modos `nextyou_interview` y `nextyou_recommend` conservan su contrato. La recomendación habitual usa el catálogo autorizado de 40 carreras y una respuesta completa. `nextyou_semantic` es experimental y acepta `constraint: "schema"` o `"gbnf"`, `count` entre 1 y 3 y `allowed_links` de referencias válidas del catálogo. Excluye sesiones y streaming. La validez de estructura no asegura pertinencia.

```json
{
  "mode": "general",
  "stream": true,
  "max_tokens": 128,
  "messages": [{"role":"user","content":"Explica por qué flota el hielo."}]
}
```

SSE contiene eventos `data:`, fragmentos de texto en `choices[0].delta.content`, un motivo de cierre y `[DONE]`. Los errores tras iniciar flujo llegan en un evento. La telemetría de respuesta aparece en `zeus.metrics` y puede faltar en errores. RSS es RAM del proceso. La VRAM informada es el uso total de GPU muestreado.

**Límites actuales.** Una generación simultánea, 24 000 bytes por solicitud API, 3000 caracteres por mensaje, 24 mensajes o 12 000 caracteres de historial y salida de 16–384 tokens. La ventana es de 2048 tokens en General y de 4096 en la recomendación habitual. Las sesiones API expiran tras 30 minutos de inactividad y comparten un máximo global de 32. Al usar un UUID envía solo el mensaje nuevo. El borrado de NextYou aplica además el ámbito de propietario de su cookie. La clave compartida por varios jugadores exige ese control en el backend de la aplicación.

**Errores.** 400 para entradas inválidas, 401 para credencial inválida, 404 si falta una ruta o la API está deshabilitada, 409 si se borra una sesión durante la generación, 413 para límites de cuerpo o historial, 422 para recomendación inválida, 429 por ocupación o capacidad de sesiones y 503 por indisponibilidad o protección de recursos. Evita reintentos sin límite. Nunca registres cabeceras de autenticación ni cuerpos que contengan conversaciones.
