# Fase 13.4 · Razonamiento semántico de ZEUS

## Qué se conservó

La recomendación habitual de NextYou sigue en `nextyou_recommend`. El método experimental se invoca únicamente desde el evaluador local mediante `nextyou_semantic`. ZEUS General, Knowledge, NextYou Interview, la web de ZEUS, el proveedor anterior de Nova y las 40 simulaciones conservan sus entradas. Se utilizaron pesos locales existentes y se preservaron los controles de memoria. El cambio operativo en Nova es el borrado autenticado de entrevistas nuevas.

Se consultaron los informes 11, 11.3, 13.2 y 13.3. La Fase 13.3 mostró fallos de distinta naturaleza. La búsqueda omitió Odontología, Gastronomía y perfiles audiovisuales. La selección neuronal recomendó carreras de software sin interés confirmado. Algunas opciones pertinentes se rechazaron por índices cruzados o por cardinalidad. En otras, el campo de habilidad no coincidía con la explicación. También aparecieron asociaciones débiles aun cuando todos los IDs y textos eran auténticos. El experimento separó cada etapa para medir esos fallos por separado.

## Recuperación antes de generar

| Método | Implementación |
| --- | --- |
| A · Léxico anterior | Reproduce el ranking de la Fase 13.3. |
| B · Expresiones | Compara expresiones completas, términos específicos y un repertorio corto de equivalencias derivadas. Cada vínculo recupera una cadena auténtica, como «Producción audiovisual», «Cocina», «Odontología», «enseñar» y «Diagnóstico automotriz». No se agregaron fichas al catálogo. |
| C · Embeddings | Reutiliza `Encoder` de ZEUS Knowledge, el Qwen2 local de 0,5B en CPU, con promedio de estados ocultos y normalización. Se precalcularon los vectores de las 40 fichas y se ordenó por similitud coseno. |
| D · Híbrido | Combina B y las doce primeras posiciones de C mediante suma ponderada de rangos recíprocos. |

Para el índice neuronal se usaron nombre, tipo, área, cursos, intereses y salidas del CSV. Se cerró el proceso generativo antes de cargar el encoder y se volvió a arrancar ZEUS tras liberar el encoder. El cálculo de índice tardó **35,49 s**. El proceso informó **2347,9 MiB RSS** al finalizar y había **2177,7 MiB de RAM disponible** al comenzar. Se mantuvo el umbral original de 1800 MiB. El evaluador usa el índice temporal para las mediciones y no lo carga en NextYou.

Los diez P y veinte H son casos conocidos. Esta fase usó ocho casos focales de desarrollo derivados de sus fallos y fijó veinte perfiles nuevos S01–S20, sin reutilizar esas filas. Se congeló el conjunto con SHA-256 `3F102B851CC75D0F16D2FD10990FF891A5DD091E9A6921855E210272D3C150AD` antes de la generación reservada. Se solicitó revisión humana independiente. Las cifras usan referencias preliminares y la revisión semántica la hizo Codex. Un ID fuera de la referencia puede ser defendible. Se promedian Recall y P@k con denominador k fijo para precisión. Los dos perfiles sin indicios se cuentan por separado.

| Conjunto | Método | Recall@3 / @5 / @8 | P@3 / @5 / @8 | Latencia mediana |
| --- | --- | --- | --- | --- |
| Desarrollo focal, 8 | A | 56,3 / 56,3 / 56,3 % | 29,2 / 17,5 / 10,9 % | 0,13 ms |
| Desarrollo focal, 8 | B | 75,0 / 81,3 / 81,3 % | 37,5 / 25,0 / 15,6 % | 0,19 ms |
| Desarrollo focal, 8 | C | 37,5 / 37,5 / 37,5 % | 16,7 / 10,0 / 6,3 % | 76,90 ms |
| Desarrollo focal, 8 | D | 75,0 / 81,3 / 81,3 % | 37,5 / 25,0 / 15,6 % | 77,21 ms |
| Reserva, 18 con referencia | A | 88,0 / 89,8 / 91,7 % | 51,9 / 32,2 / 20,8 % | 0,09 ms |
| Reserva, 18 con referencia | B | 83,3 / 87,0 / 87,0 % | 48,1 / 31,1 / 19,4 % | 0,31 ms |
| Reserva, 18 con referencia | C | 43,5 / 54,6 / 68,5 % | 27,8 / 20,0 / 15,3 % | 84,50 ms |
| Reserva, 18 con referencia | D | 82,4 / 89,8 / 91,7 % | 48,1 / 32,2 / 20,8 % | 84,81 ms |

En S19 y S20, B devolvió cero candidatas en ambos. A devolvió candidatas para S19 y C/D devolvieron rankings para ambos. La similitud coseno se evaluó sin umbral de abstención. B recuperó Comunicación para «videos», Gastronomía para «preparación de alimentos» y Odontología para «cuidado dental». Conservó Educación para «enseñanza» e Ingeniería Electrónica para «circuitos». Recuperó Mecatrónica Automotriz y Mecánica por «reparación de automóviles», con otras especialidades de mantenimiento entre ambas. Eliminó Trabajo Social de «redes sociales» y lo conservó para «programas sociales». B perdió cobertura global en la reserva frente a A. D igualó su Recall@8, con más latencia y sin mejorar Recall@3.

## Generación restringida y evaluación

El motor instalado reportó **llama.cpp b7757 (c945aaaef)**. Tanto GBNF como JSON Schema funcionaron en inferencia real para videos y preparación de alimentos. El modo experimental crea su propia gramática o esquema solo con referencias presentes en el catálogo autorizado. Una referencia codifica profesión y vínculo en una sola cadena. NextYou recupera el nombre, interés y evidencia canónica, verifica referencias y duplicados y conserva la explicación neuronal como propuesta de exploración. Se pide una, dos o tres opciones según cuántas candidatas tengan respaldo. El prototipo formula una pregunta adicional si faltan candidatas. Esta ruta jamás se activa automáticamente en la interfaz principal.

Las explicaciones recibieron revisión semántica por separado. La selección por enum impide confundir cadenas de referencia, pero aún admite analogías demasiado amplias si el recuperador las incluye. La reserva usa intereses en texto libre y no mide sistemáticamente el manejo de fortalezas y preferencias educativas complejas. El formato las conserva en campos separados. No se comprobó que la gramática elimine afirmaciones hipotéticas impropias.

| Flujo, 20 perfiles nuevos | Tres opciones | Una o dos opciones | Solo aclaración | Rechazos |
| --- | ---: | ---: | ---: | ---: |
| Actual | 9 | 0 | 2 | 9 |
| Experimental B + JSON Schema | 5 | 13 | 2 | 0 |

Los dos casos sin indicios se clasificaron como insuficientes en el evaluador del flujo actual, sin envío al modelo. El experimental generó salida estructuralmente válida en **18 de 18** inferencias y recuperó 26 de 34 opciones de las referencias preliminares. El flujo actual validó **9 de 18** inferencias y recuperó 16 de 27 opciones de las referencias. Los resultados miden formatos funcionales distintos. El experimental entregó tres profesiones en menos perfiles y produjo más preguntas. La necesidad de una pregunta adicional depende de la calidad de las opciones restantes, no únicamente de su cantidad.

| Perfil | Actual | Experimental | Revisión de las opciones experimentales |
| --- | --- | --- | --- |
| S01 · Salud ocupacional | C12, C24, C06 | C24, C15, C12 | Enfermería coincide directamente. Trabajo Social y Nutrición extrapolan desde «salud». |
| S02 · Identidad visual e ilustración | Rechazo | C26 + pregunta | Diseño Gráfico está respaldada. Faltó explorar la relación plausible con creación de contenido. |
| S03 · Asesoría legal | Rechazo | C21 + pregunta | Derecho es una alternativa sólida. Pedir otro interés evita inventar opciones. |
| S04 · Procesos y producción | C06, C31, C03 | C06 + pregunta | Industrial es pertinente. Automatización era una alternativa defendible, omitida por el recuperador. |
| S05 · Auditoría y contabilidad | Rechazo | C17, C37 + pregunta | Ambas opciones son directamente pertinentes. |
| S06 · Materiales y tutoría | Rechazo | C23, C07, C25 | Educación encaja. Ingeniería Civil y Arquitectura amplían indebidamente el sentido de «diseño de materiales». |
| S07 · Gestión y fiscalización ambiental | Rechazo | C09 + pregunta | Ambiental es directamente pertinente. |
| S08 · Instrumentación y robótica | Rechazo | C31, C05 + pregunta | Ambas opciones se sostienen con evidencia del área. |
| S09 · Pastelería y negocio de postres | C35, C36, C39 | C35 + pregunta | Gastronomía es directa. La relación con emprendimiento podría ampliar las alternativas. |
| S10 · Guiado e idiomas | C40, C27, C39 | C40, C20 + pregunta | Turismo es directo. Negocios Internacionales se relaciona parcialmente con idiomas. |
| S11 · Obras y construcción | C07, C25, C38 | C07, C25 + pregunta | Ambas opciones son pertinentes. |
| S12 · Precisión manual y consultorio dental | Rechazo | C14, C33 + pregunta | Odontología es directa. El vínculo con Electricidad Industrial por precisión manual es débil. |
| S13 · Campañas y marca | C19, C26, C39 | C39, C26, C30 | Las dos primeras encajan. Diseño Web es una alternativa visual más indirecta. |
| S14 · Compras, despacho y almacén | C38, C06, C16 | C38, C06, C16 | Logística e Industrial encajan directamente. Administración tiene un vínculo más general con operaciones. |
| S15 · Servidores y redes | Rechazo | C28 + pregunta | Redes y Nube encaja. Se omitió Soporte TI como otra alternativa posible. |
| S16 · Historias y periodismo | C22, C02, C39 | C22 + pregunta | Comunicación es directa. El resultado evita asociar el interés con Ciencia de Datos. |
| S17 · Electricidad y mantenimiento | C33, C31, C05 | C33, C31, C32 | Electricidad y Automatización encajan. Mecatrónica es indirecta y exigiría interés automotriz adicional. |
| S18 · Pruebas de software | Rechazo | C03, C27 + pregunta | Ambas opciones son directas. |
| S19 · Indecisión | Insuficiente | Solo pregunta | Aclaración prevista. |
| S20 · Intereses difusos | Insuficiente | Solo pregunta | Aclaración prevista. |

Las preguntas de S19 y S20 estaban previstas. S02, S04, S09 y S15 muestran aclaraciones que aportan poco antes de mostrar una segunda alternativa temáticamente plausible. Son fallos de cobertura, distintos de una decisión de abstenerse por falta de datos. La tabla identifica coincidencias débiles de las salidas aceptadas. Varias razones proponen actividades hipotéticas, pero en S01 se extrapolaron funciones profesionales desde «salud» sin evidencia específica de prevención ocupacional para todas las opciones. El sistema aún necesita distinguir esas extrapolaciones de hechos del catálogo.

| Medición, muestra reservada | Actual | Experimental |
| --- | --- | --- |
| Latencia HTTP | 2,841–5,576 s | 1,179–4,436 s |
| Tokens de entrada / salida | 1787–1793 / 52–86 | 256–440 / 37–153 |
| Primer texto visible | 1,09–1,20 s | 0,19–0,55 s |
| Velocidad | 37,93–38,92 tokens/s | 37,55–41,16 tokens/s |
| RAM libre inicial | 1941–2058 MiB | 1567–2271 MiB |
| RSS del proceso | 693,0–693,9 MiB | 703,1–707,5 MiB |
| VRAM total usada | 3955–3956 MiB | 3664–3713 MiB |

El servidor no adjunta métricas de generación a salidas rechazadas por su validador de recomendaciones. La latencia incluye carga y comunicación local. No hubo errores de memoria en estas tandas.

## Regresión de ZEUS General

Se enviaron las mismas siete consultas reales antes y después del reinicio, con el mismo modelo, límites y sin historial. **7/7 respuestas de texto fueron idénticas.** Las entradas usaron 129–145 tokens, las salidas 11–128 y ninguna recibió fichas vocacionales ni restricciones de estructura. Se comprobó ciencia, filosofía, Python, matemáticas, conversación y comprensión de un texto breve. En historia, ambos pases acertaron el 28 de julio de 1821 y José de San Martín, añadieron «Palacio de Gobierno» sin respaldo en la consulta y quedaron truncados. El menú de picnic también quedó truncado por el límite. Estos comportamientos ya estaban en la medición previa. La ruta Knowledge y el índice documental se mantuvieron separados. No se repitió una evaluación documental completa.

## Privacidad y borrado

El backend de NextYou deriva un identificador de ZEUS a partir de una cookie aleatoria de propietario, el UUID local y un HMAC. La cookie es HttpOnly, SameSite Strict y está limitada a la ruta local. El navegador no aporta el identificador remoto directamente. ZEUS autentica DELETE bajo la misma clave de backend y borra bajo el bloqueo de estado. Si hay una generación registrada, se marca para cancelar y se comprueba la marca antes de guardar su respuesta. Se conserva un mismo ámbito por perfil de navegador. Personas que compartan navegador comparten sus datos locales. Una sesión previa al cambio puede quedar en el ámbito legado hasta el TTL. Si el servidor no confirma el borrado, Nova indica que eliminó el perfil local y no pudo confirmar el borrado remoto.

Con datos ficticios y ZEUS real se comprobó que un segundo navegador lógico con otro valor de cookie no puede borrar la entrevista del primero ofreciendo el mismo UUID. Se verificó DELETE idempotente y rechazo sin ámbito de propietario. Una eliminación durante SSE devolvió 409, liberó el motor y el mismo UUID perdió el recuerdo antes de cualquier borrado adicional. El cotejo se hizo sin mostrar credenciales.

Una prueba adicional en Chrome pulsó «Reiniciar entrevista» con una entrevista real ficticia. El guardado quedó sin perfil, UUID ni marca de tiempo. Nova confirmó el borrado remoto y el UUID anterior no recuperó el marcador ficticio. En una prueba independiente de restricciones se le pidió al modelo producir C99. Tanto GBNF como JSON Schema devolvieron exclusivamente C22, el ID permitido. Proporcionar C99 en la lista autorizada produjo HTTP 400.

## Decisión y reproducción

Conservar la recomendación habitual de NextYou. B aporta mejoras claras para las expresiones conocidas y la nueva estructura elimina rechazos sintácticos en la muestra. Su recuperación global quedó por detrás de A en la reserva, produjo menos conjuntos completos de tres y todavía admite asociaciones débiles. D igualó la cobertura de A a ocho posiciones con más latencia y menor cobertura a tres. C usó más RAM y su desempeño aislado fue inferior en esta evaluación. GBNF y JSON Schema quedan disponibles para pruebas vocacionales, con JSON Schema como formato del evaluador reservado. El borrado autenticado se usa en el flujo local de Nova.

Archivos NextYou: `server/zeus-semantic.js`, `server/zeus-provider.js`, `src/orientador/zeusUi.ts`, `scripts/zeus.check.mjs`, `scripts/zeus-privacy.check.mjs`, `scripts/zeus-semantic-cases.json`, `scripts/zeus-semantic.evaluate.mjs` y `scripts/zeus-semantic-embeddings.py`. En ZEUS se cambiaron `scripts/zeus_api.py`, `scripts/phase8_web.py` y `scripts/phase9_engine.py`.

Para reproducir, exportar primero los embeddings usando el encoder local de Knowledge con llama.cpp descargado. El script de embeddings utiliza las protecciones de memoria existentes y escribe el índice en el destino indicado. Tras arrancar ZEUS local, la variable `ZEUS_EMBEDDING_RESULTS` puede apuntar a ese archivo para evaluar C y D. Los perfiles reservados del archivo deben permanecer cerrados para ajustes.

```powershell
$zeus = '..\AsistenteIA - copia\ZEUS-LLM'
& "$zeus\.venv-qlora\Scripts\python.exe" -B scripts/zeus-semantic-embeddings.py $zeus "$env:TEMP/zeus-134-vectors.json"
$env:ZEUS_EMBEDDING_RESULTS = "$env:TEMP/zeus-134-vectors.json"
node scripts/zeus-semantic.evaluate.mjs retrieval
node --env-file=.env.local scripts/zeus-semantic.evaluate.mjs probe
node --env-file=.env.local scripts/zeus-semantic.evaluate.mjs semantic
node --env-file=.env.local scripts/zeus-semantic.evaluate.mjs current
node --env-file=.env.local scripts/zeus-privacy.check.mjs
```
