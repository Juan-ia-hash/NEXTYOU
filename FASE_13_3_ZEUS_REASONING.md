# Fase 13.3 · Razonamiento vocacional experimental de ZEUS

## Método y arquitectura

Se conservó la recomendación actual de NextYou. El prototipo experimental en `server/zeus-reasoning.js` y su evaluador en `scripts/zeus-reasoning.evaluate.mjs` se ejecutan fuera de la interfaz. Emplean el mismo modelo Qwen3-4B-Instruct-2507 Q4_K_M, el catálogo autorizado de 40 profesiones y llamadas secuenciales a ZEUS local.

| Configuración | Implementación |
| --- | --- |
| A · Referencia | Resultados registrados en Fase 13.2. Usa `nextyou_recommend` con las 40 fichas compactas. P01 se verificó en la ejecución anterior con dos datos confirmados. |
| B · Catálogo completo | Misma ruta y catálogo compacto. Añade instrucciones para exigir vínculos concretos, usar las preferencias solo como contexto y copiar la evidencia del ID correcto. |
| C · Recuperación y comparación | Interpreta los campos confirmados por separado. Clasifica las 40 profesiones, envía hasta 6, 8 o 10 fichas candidatas a ZEUS y valida los IDs y las referencias devueltas. Cuando hay menos de tres candidatas con evidencia, solicita una aclaración sin generar tres opciones artificiales. |

C reutiliza los IDs, nombres, tipo de formación, área, intereses afines, cursos relacionados y salidas laborales del CSV oficial. Los cursos son campos del catálogo, no títulos ni habilidades que el estudiante ya posea. El índice deriva únicamente posiciones temporales y coincidencias léxicas del CSV. Elimina coincidencias basadas solo en términos genéricos, pondera principalmente la evidencia de intereses y utiliza las fortalezas específicas y el tipo de formación como señales secundarias. Las preferencias sobre becas, oferta pública, horarios y ubicación no se convierten en afirmaciones sobre disponibilidad. No se añadieron fichas ni metadatos permanentes. Los errores del prototipo pueden revelar sinónimos y expresiones que convendría revisar con el propietario.

En C, ZEUS compara las candidatas y genera una razón para cada decisión. La solicitud experimental es una llamada sin sesión al transporte `general` de ZEUS. Incluye únicamente el perfil ficticio y sus fichas candidatas. Las demás conversaciones generales no pasan por el evaluador ni reciben el catálogo de NextYou. El backend resuelve nombres y evidencia por ID y comprueba que el par interés–evidencia pertenezca a la candidata. Una referencia correcta todavía puede acompañar una justificación poco pertinente. El texto libre de esa justificación requiere revisión semántica.

## Causas examinadas

La Fase 13.2 mostraba una combinación de problemas. El modelo debía comparar 40 carreras y reproducir textos literales en una sola salida. El formato anterior admitía enlazar actividades con datos generales como «curiosidad» o «universidad», y el validador solo comprobaba que ambas referencias existieran. Además, el catálogo compacto dejaba fuera intereses afines y cursos del CSV que ayudan a discriminar entre perfiles. El contraste experimental entre A, B y C evalúa estos factores, aunque C cambia varias cosas a la vez y no permite atribuir la diferencia a una sola. No se extrajeron conclusiones sobre el entrenamiento original del modelo.

## Criterios de evaluación

El conjunto de desarrollo contiene P01–P10. A se toma del informe anterior. B y C usan el modelo y los límites indicados en el evaluador. Antes de inferir en el conjunto reservado se declararon H01–H20, con ejemplos de salud, arte, ciencias sociales, ingeniería, economía, educación, ambiente, oficios y dos perfiles indecisos. Las carreras esperadas de cada perfil se registraron como referencias preliminares. Una opción ausente del listado puede ser pertinente si el vínculo es defendible. Los aciertos en referencias y la revisión semántica se registran por separado.

Se distingue entre respuesta HTTP aceptada, tres recomendaciones válidas, solicitud de aclaración y rechazo. El objetivo de 90 % estructural se informa tanto sobre casos que sí enviaron una inferencia de recomendación como sobre el conjunto completo. Se comparan ajuste al interés, apoyo de la habilidad citada, respeto de preferencias, errores de ID y frecuencia por profesión. Para la selección en desarrollo, se favorece la configuración con más recomendaciones estructuralmente válidas y menos asociaciones débiles. Si la calidad es equivalente, se prefiere el conjunto más pequeño.

## Comparación en desarrollo

| Configuración | Tres opciones válidas | Aclaración | Rechazo | Lectura |
| --- | ---: | ---: | ---: | --- |
| A · Fase 13.2 | 7/10 | 0 | 3 | Dos respuestas aceptadas por ZEUS mezclaron la evidencia de carreras. ZEUS rechazó una antes de entregarla. |
| B · 40 fichas e instrucciones ampliadas | 8/10 | 0 | 2 | Restauró una recomendación relevante para P06, pero siguió eligiendo software para P04, P05, P07, P08 y P09. Los fallos de P01 y P10 incluyeron evidencia copiada de manera incorrecta. |
| C preliminar · Hasta 6 | 1/10 | 2 | 7 | El modelo devolvió índices de evidencia sin respetar el par registrado. |
| C preliminar · Hasta 8 | 2/10 | 2 | 6 | P03 se recuperó con más candidatas. |
| C preliminar · Hasta 10 | 2/10 | 2 | 6 | En los casos suplementarios no mejoró la salida aceptada. Se reutilizó el resultado cuando la lista ordenada era idéntica. |
| C revisada · Hasta 8 | 7/10 | 2 | 1 | Siete de las ocho inferencias pasaron el esquema. Las referencias locales al par interés–evidencia eliminaron gran parte de los fallos de índices. |

La C revisada numera hasta tres pares interés–evidencia dentro de cada candidata. El motor elige el ID y una referencia única. El programa recupera el interés y la ficha de ese par. Conserva una referencia opcional a una habilidad declarada y una justificación generada. Esta revisión se decidió exclusivamente con P01–P10. Se fijaron ocho candidatas como máximo antes de evaluar H01–H20.

| Perfil | B · IDs aceptados | C revisada · IDs aceptados | Revisión semántica de C revisada |
| --- | --- | --- | --- |
| P01 | Rechazo | C27, C30, C03 | Las tres conectan con programar. C27 atiende la preferencia técnica. C30 llamó «habilidad de programación» a un interés, aunque el índice señalaba lógica. |
| P02 | C12, C11, C15 | C12, C15, C24 | Atención, salud y deporte sustentan la selección. C12 y C15 cruzaron las habilidades «empatía» y «constancia» entre índice y texto. |
| P03 | C26, C30, C03 | C26, C39, C25 | Diseño e ilustración, redes y diseño arquitectónico son vínculos más concretos que software general. C26 citó comunicación visual en el texto y creatividad en el índice. |
| P04 | C03, C27, C40 | C40, C20, C12 | Turismo y negocios internacionales se relacionan con atender, viajar e idiomas. Enfermería extrapola de atención a atención sanitaria. La razón de C20 llamó «experiencia» a un interés en viajar. No se confirmó oferta cerca de casa. |
| P05 | C06, C16, C03 | C16, C36, C19 | Negocios y emprendimiento sustentan las tres. Ninguna salida acredita que se puedan combinar estudio y trabajo. |
| P06 | C32, C05, C08 | C32, C31, C08 | Autos y máquinas sustentan las tres. C32 y C31 son programas técnicos. C08 es universitaria y sirve como alternativa exploratoria. |
| P07 | C09, C31, C27 | Rechazo | La selección generada incluía Ambiental, Datos y Psicología. Al menos una referencia no correspondió a las candidatas presentadas, así que se descartó íntegramente. |
| P08 | C03, C07, C27 | Aclaración | Solo se recuperaron Derecho y Economía con evidencia literal. El umbral descartó una tercera opción antes de inferir. |
| P09 | C02, C03, C04 | C18, C02, C37 | Economía, Datos y Contabilidad se ajustan a análisis y números. La razón de C18 llamó «habilidad» a un interés. La preferencia de oferta pública o beca se conserva como restricción no verificable. |
| P10 | Rechazo | Aclaración | El recuperador no equipara «videos» con «producción audiovisual». En este caso abstenerse evita una sugerencia débil, pero también pierde una alternativa plausible del catálogo. |

Por frecuencia de publicación experimental, A tuvo C27 y C30 cuatro veces cada una, C01 y C03 dos veces, y nueve IDs una vez. B tuvo C03 cinco veces, C27 tres veces y los demás IDs una vez. C revisada tuvo C12 dos veces y otros 19 IDs una vez. Los tres resultados explícitos de desarrollo de software/web en C revisada (C03, C27 y C30) se concentraron en P01, que sí declaró programar. La selección de C mejoró la pertinencia en la revisión interna. La revisión también identificó explicaciones que confundieron referencias o inferencias con hechos confirmados.

| Configuración | Latencia HTTP (s) | Entrada / salida (tokens) | Primer texto (s) | tokens/s | RSS de inferencia (MiB) | VRAM total (MiB) |
| --- | --- | --- | --- | --- | --- | --- |
| A, Fase 13.2 | 3,205–6,754 en éxitos P02–P10 | 1787–1813 / 75–93 | 1,156–1,609 | 32,95–38,65 | 691,8–694,7 | 3967–3975 |
| B | 2,592–6,810 | 1889–1896 / 52–90 | 1,188–1,297 | 37,93–38,78 | 692,1–694,8 | 3954–4002 |
| C preliminar 6 | 3,966–6,654 | 533–723 / 140–209 | 0,406–0,484 | 40,08–40,61 | 690,7–701,1 | 3664–3720 |
| C preliminar 8 | 3,724–6,654 | 533–836 / 130–180 | 0,406–0,563 | 39,05–40,61 | 690,7–701,1 | 3664–3720 |
| C preliminar 10 | 3,966–6,654 | 533–929 / 140–192 | 0,406–0,625 | 39,05–40,61 | 690,7–701,1 | 3664–3720 |

Las métricas de A son históricas y el TTFT incluye una consulta diagnóstica de P01. B y C se agruparon por configuración para evitar cargar y descargar el motor en cada fila. El motor usa 4096 tokens en `nextyou_recommend` y 2048 en `general`. Las diferencias de latencia incluyen el contexto, la longitud de salida y la carga inicial. Las aclaraciones no ejecutaron inferencia.

## Regresión de ZEUS General

Las siete peticiones independientes sin sesión usaron `mode: general`, sin historial previo ni catálogo, y devolvieron HTTP 200. El código de ZEUS añade el catálogo solo en `nextyou_recommend`. Knowledge se activa por separado mediante `knowledge: true` y no se cambió en esta fase. La entrevista y el proveedor anterior de Nova conservan sus rutas originales.

| Tema | Resultado observado |
| --- | --- |
| Nikola Tesla | Identificó sus contribuciones y su asociación con la corriente alterna. |
| Historia | Acertó 1821 y mencionó a José de San Martín. Añadió la fecha errónea del 9 de julio y atribuyó una proclamación a Túpac Amaru II. La respuesta quedó truncada. Se considera un fallo factual. |
| Ciencia | Explicó correctamente la dispersión de Rayleigh y por qué se dispersa más el azul. |
| Filosofía | Dio una distinción breve, aunque presentó una formulación como categórica. |
| Matemáticas | Mostró 3x = 15 y x = 5. |
| Programación | Entregó la expresión válida max([2, 7, 4]). |
| Conversación libre | Dio dos ideas de menú. La sugerencia de llevar fresas sin refrigeración no se evaluó para conservación prolongada. |

En estas siete solicitudes se observaron 130–142 tokens de entrada, 11–128 de salida, 0,140–0,157 s hasta el primer texto y 41,52–44,03 tokens/s. El RSS fue de 701,1–701,3 MiB y el uso total de GPU de 3669–3696 MiB. No se midió un conjunto general previo bajo las mismas condiciones, por lo que esta prueba comprueba el funcionamiento y los fallos observados, sin atribuir cambios de calidad al prototipo.

## Evaluación reservada de C revisada

La configuración de hasta ocho candidatas se ejecutó con H01–H20 después de fijar el prototipo y el conjunto reservado. Se conservaron los resultados sin modificar las instrucciones después de la prueba. Los SHA-256 al comenzar fueron `45CEE42EB2B248417A92114D5171A5942BED2ED488C9D397041978D7E320D92F` para el prototipo y `95B0681B6032615BE1429228EB49B9CAE180AA34119F3C9FEEC4E619D34BA92A` para el evaluador con los perfiles.

**Resultado:** 6/11 (54,5 %) de las inferencias generaron tres recomendaciones válidas. Esto equivale a 6/20 (30 %) del conjunto completo. Hubo cinco rechazos por formato o referencia y nueve aclaraciones. Las dos aclaraciones para perfiles explícitamente indecisos eran las previstas. En otros siete perfiles el recuperador encontró menos de tres candidatas con evidencia léxica. Entre las 18 opciones aceptadas, 13 coincidieron con los IDs previstos. Esa coincidencia es un indicador preliminar y no valida la explicación.

| Perfil reservado | Resultado | Revisión semántica de la salida o del fallo |
| --- | --- | --- |
| H01 · Salud comunitaria | C12, C24, C14 | Enfermería encaja directamente. Trabajo Social es plausible para apoyo comunitario. Odontología se apoyó en «salud» y la razón exageró su especificidad. |
| H02 · Ilustración y marca | C26, C30, C25 | Diseño Gráfico y Diseño Web aportan aplicaciones visuales. La coincidencia con Arquitectura se basó en «diseño» y la explicación la presentó como demasiado directa. C30 respeta el tipo técnico. |
| H03 · Comunidad y programas sociales | C24, C13, C21 | Trabajo Social es el vínculo más fuerte. Psicología es plausible. Derecho usó un curso genérico como prueba de trabajo en programas sociales. |
| H04 · Circuitos y telecomunicaciones | Aclaración, una candidata | Se recuperó Electrónica. El índice no encontró evidencia suficientemente literal en otras fichas. |
| H05 · Contabilidad y análisis | C17, C18, C02 | Las tres tienen relación defendible. Contabilidad y Economía coinciden con las referencias previstas y Ciencia de Datos aporta una alternativa con cálculo. |
| H06 · Enseñanza y tutoría | Aclaración, una candidata | Educación fue la única candidata. La pregunta genérica pierde una oportunidad de distinguir entre enseñar y acompañar el aprendizaje. |
| H07 · Gestión ambiental y campo | Rechazo por referencia | Ingeniería Ambiental y Civil eran plausibles. El texto añadió Administración con una asociación débil y no produjo un conjunto verificable. |
| H08 · Mecánica automotriz | Rechazo por referencia | Los tres IDs propuestos eran pertinentes. La salida falló al señalar sus vínculos. |
| H09 · Preparación de alimentos | Aclaración, una candidata | Recuperó Nutrición y dejó fuera Gastronomía, una omisión importante del índice. |
| H10 · Hoteles, atención y viajes | Rechazo por referencia | Turismo y Negocios Internacionales eran pertinentes. Enfermería se apoyó en atención genérica. |
| H11 · Obras y construcción | Aclaración, dos candidatas | Ingeniería Civil y Arquitectura eran razonables. El umbral estricto impidió presentarlas como dos opciones. |
| H12 · Cuidado dental | Aclaración, una candidata | La recuperación omitió Odontología. El resultado revela un fallo de cobertura léxica. |
| H13 · Redes sociales y contenido | C39, C24, C19 | Marketing Digital y Marketing encajan. Trabajo Social confundió «redes sociales» con «programas sociales». |
| H14 · Logística y almacén | Aclaración, dos candidatas | Logística e Industrial eran pertinentes. La opción técnica sí estaba presente. |
| H15 · Reparación y soporte | Rechazo por referencia | Soporte TI y Mecatrónica eran plausibles. El modelo no mantuvo referencias válidas para el conjunto. |
| H16 · Periodismo y audiovisual | Aclaración, dos candidatas | Comunicación fue pertinente. Ingeniería Industrial coincidió por un término genérico. |
| H17 · Energía y electricidad | Rechazo por cardinalidad | El modelo devolvió solo Electricidad Industrial pese a contar con tres candidatas. |
| H18 · Programación y aplicaciones | C27, C03, C30 | Las tres encajan con programar o crear aplicaciones. |
| H19 · Indecisión y curiosidad | Aclaración prevista | El prototipo pidió una actividad concreta. |
| H20 · Intereses difusos y cercanía | Aclaración prevista | La organización y la cercanía no se usaron para inventar una vocación. |

La frecuencia en H01–H20 fue C24 tres veces, C30 dos veces y C02, C03, C12, C13, C14, C17, C18, C19, C21, C25, C26, C27 y C39 una vez cada una. La C revisada en desarrollo registró 3,450–4,920 s de latencia, 524–815 tokens de entrada y 123–176 de salida, 0,375–0,594 s hasta el primer texto, 40,08–40,73 tokens/s, 701,2–701,6 MiB de RSS, 1646–1691 MiB de RAM libre del sistema antes de la llamada y 3669–3680 MiB de VRAM total usada. En la reserva, los rangos fueron 1,531–4,606 s, 511–827 tokens de entrada y 47–166 de salida, 0,328–0,875 s al primer texto, 40,25–40,97 tokens/s, 380,7–701,6 MiB de RSS, 1665–1782 MiB de RAM libre antes de la llamada y 3669–3674 MiB de VRAM usada. No se observaron errores de memoria.

La revisión semántica anterior la realizó Codex. La revisión humana independiente solicitada sigue pendiente. Para esa revisión quedan explícitos los criterios: pertinencia del interés, respaldo de la habilidad citada, concordancia con la evidencia, conservación de preferencias y separación entre hechos del estudiante y posibilidades de exploración.

## Privacidad y borrado de una entrevista

Se sembró una entrevista ficticia con un nombre de prueba en ZEUS y en un navegador Chrome aislado se pulsó «Reiniciar entrevista». El guardado local quedó con el perfil vacío y sin el UUID ni su marca de tiempo. Una petición posterior con el UUID anterior y la misma clave de backend recuperó el nombre ficticio, confirmando que el reinicio actual no borra de inmediato la sesión de ZEUS.

La API actual indexa por clave autenticada y UUID y dispone de `reset_session` dentro de una llamada de generación. Tampoco separa por jugador los UUID que comparten una clave de backend. El TTL sigue siendo de 30 minutos. Un endpoint de borrado debería verificar la propiedad en el backend de NextYou con una capacidad o sesión de jugador y resolver allí el UUID. ZEUS debería borrar bajo su bloqueo de estado y rechazar escrituras de una generación que ya estaba en curso cuando se eliminó esa sesión. La prueba de aceptación debe cubrir propietario, segundo jugador, petición simultánea, idempotencia y recuerdo posterior. El endpoint no se implementó en esta fase.

## Decisión

La versión experimental queda fuera de producción. La mejora en desarrollo no se sostuvo en el conjunto reservado y no alcanzó el objetivo del 90 %. B elevó la validez a 8/10, pero dejó recomendaciones de software sin respaldo y mantuvo errores de evidencia. C aportó más diversidad en desarrollo y menos texto de entrada, con pérdidas de cobertura y referencias inválidas en la reserva. El proveedor actual, ZEUS General, Knowledge, la entrevista y las 40 simulaciones se conservaron. Se ejecutaron las comprobaciones del puente existente y las comprobaciones del prototipo para referencias, duplicados y ambigüedad.

Para reproducir la evaluación local, con ZEUS activo y la clave guardada en el entorno ignorado por Git:

```powershell
node --env-file=.env.local scripts/zeus-reasoning.evaluate.mjs baseline-prompt
node --env-file=.env.local scripts/zeus-reasoning.evaluate.mjs development
node --env-file=.env.local scripts/zeus-reasoning.evaluate.mjs holdout 8
node --env-file=.env.local scripts/zeus-reasoning.evaluate.mjs general
```

El comando de desarrollo usa el formato revisado actual con los tres tamaños. La tabla de C preliminar corresponde al primer formato, con índices independientes de interés y evidencia.
