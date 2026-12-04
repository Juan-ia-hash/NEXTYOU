# Fase 13.2 · Validación neuronal y vocacional de ZEUS

**Resultado:** siete de los diez perfiles produjeron tres opciones que pasaron la validación estructural, incluido P01 de la prueba anterior. La pertinencia vocacional fue irregular. ZEUS encontró opciones directamente relacionadas con varios perfiles y también repitió carreras de software para perfiles que no habían declarado interés en programar. La interfaz y el proveedor de producción se conservaron sin cambios en esta fase.

## Método

P02–P10 se evaluaron una vez cada uno y en orden, con Qwen3-4B-Instruct-2507 Q4_K_M, temperatura 0, un máximo de 384 tokens y las 40 fichas autorizadas. Se usaron intereses, fortalezas y preferencia declarada de los perfiles ficticios del CSV oficial. Cada solicitud vocacional fue independiente y pasó por el validador que usa el puente NextYou. Los resultados de P01 proceden de la Fase 13. Los datos de salud personal, identificadores, ciudad, notas y presupuesto se excluyeron de las solicitudes a ZEUS. La etiqueta «Preferencias» no se interpretó como prueba de una aspiración diferente. Se revisó si cada asociación se sostiene y si respeta la preferencia registrada.

La columna «Justificaciones devueltas» transcribe el dato referenciado y las salidas laborales de cada opción, con la puntuación abreviada. Las opciones de las filas rechazadas no se muestran al jugador. ZEUS no devuelve los candidatos cuando su validador interno rechaza la respuesta.

## Resultados por perfil

| Perfil y datos confirmados | Validez estructural | Tres recomendaciones y justificaciones devueltas | Evaluación semántica |
| --- | --- | --- | --- |
| **P01** · Tecnología, programación y videojuegos. Lógica y paciencia. Prefiere una carrera corta para trabajar pronto, dato del CSV que no se incluyó en la prueba anterior. | **Válida** por NextYou | **C01 Ingeniería de Sistemas** · Intereses → desarrollo de software, análisis de sistemas y gestión de proyectos TI. **C27 Desarrollo de Software** · Intereses → programación, soporte de aplicaciones y pruebas de software. **C30 Diseño y Desarrollo Web** · Intereses → desarrollo web, maquetación y diseño de interfaces. | Las tres se relacionan con tecnología o programación. C27 tiene el vínculo más directo. C30 explora desarrollo digital aunque la razón no explica su relación específica con videojuegos. La prueba no permite juzgar si ZEUS habría priorizado una carrera corta. |
| **P02** · Salud, ayudar y deporte. Empatía y constancia. Universidad. | **Válida** | **C12 Enfermería** · Habilidades → hospitales y clínicas, salud comunitaria y salud ocupacional. **C13 Psicología** · Intereses → psicología clínica y educativa y recursos humanos. **C15 Nutrición y Dietética** · Preferencias → nutrición clínica y deportiva e industria alimentaria. | Enfermería y Psicología son coherentes con ayudar y con el interés por salud. Nutrición deportiva también encaja, pero ZEUS fundamentó esa opción solo en «universidad», una razón demasiado genérica. |
| **P03** · Dibujo, diseño y redes sociales. Creatividad y comunicación visual. Quiere algo creativo con salida laboral. | **Válida** | **C26 Diseño Gráfico** · Intereses → marca, diseño digital e ilustración. **C30 Diseño y Desarrollo Web** · Intereses → desarrollo web, maquetación e interfaces. **C03 Ingeniería de Software** · Habilidades → desarrollo web o móvil, calidad y arquitectura de software. | C26 y C30 tienen aplicaciones visuales concretas. C03 tiene un vínculo parcial por desarrollo de interfaces o aplicaciones, pero la ficha citada es amplia y el perfil no confirma interés en programar. |
| **P04** · Idiomas, viajes y atención. Sociabilidad e inglés. Prefiere estudiar cerca de casa. | **Rechazada por NextYou** · ZEUS devolvió HTTP 200, pero una ficha no correspondía al ID. | **C03 Ingeniería de Software** · Intereses → desarrollo de software, análisis de sistemas y gestión TI. **C27 Desarrollo de Software** · Habilidades → programación, soporte y pruebas. **C40 Turismo y Hotelería** · Preferencias → guiado turístico, hoteles y agencias de viaje. | C03 recibió la descripción de C01. Las dos opciones de software carecen de apoyo suficiente. C40 encaja con viajes, idiomas y atención, pero la razón citada no puede confirmar oferta cercana y cita el dato menos pertinente. |
| **P05** · Negocios, emprender y liderar. Organización e iniciativa. Quiere trabajar y estudiar a la vez. | **Válida** | **C16 Administración** · Intereses → gestión de empresas, emprendimiento y operaciones. **C01 Ingeniería de Sistemas** · Habilidades → desarrollo de software, análisis de sistemas y gestión TI. **C30 Diseño y Desarrollo Web** · Preferencias → desarrollo web, maquetación e interfaces. | Administración encaja directamente. La organización es transferible a proyectos TI, pero no justifica priorizar Sistemas. La razón de C30 no evidencia compatibilidad con un horario de estudio y trabajo. |
| **P06** · Máquinas, reparación y autos. Trabajo manual y resolver problemas. Programa técnico. | **Rechazada por ZEUS** · HTTP 422. | ZEUS no devolvió las opciones ni las justificaciones. | Sin salida evaluable. |
| **P07** · Medio ambiente, naturaleza e investigación. Curiosidad y observación. Universidad pública. | **Válida** | **C09 Ingeniería Ambiental** · Intereses → gestión ambiental, consultoría y fiscalización. **C27 Desarrollo de Software** · Habilidades → programación, soporte y pruebas. **C38 Logística y Operaciones** · Preferencias → almacén, despacho y compras. | C09 coincide directamente. Curiosidad y observación son demasiado generales para priorizar C27. La preferencia por universidad pública no justifica C38 ni prueba disponibilidad pública. |
| **P08** · Debate, lectura y sociedad. Argumentación y redacción. Universidad. | **Rechazada por NextYou** · ZEUS devolvió HTTP 200, pero una ficha no correspondía al ID. | **C03 Ingeniería de Software** · Habilidades → desarrollo web o móvil, calidad y arquitectura. **C27 Desarrollo de Software** · Habilidades → programación, soporte y pruebas. **C23 Educación** · Intereses → psicología clínica y educativa y recursos humanos. | Las dos opciones de software no están respaldadas por las fortalezas citadas. Educación podría relacionarse con lectura y sociedad, pero ZEUS le atribuyó salidas de C13 Psicología. |
| **P09** · Números, orden y análisis. Cálculo y responsabilidad. Opción pública o con beca. | **Válida** | **C02 Ciencia de Datos** · Habilidades → análisis de datos, ciencia de datos y análisis de negocios. **C03 Ingeniería de Software** · Habilidades → desarrollo web o móvil, calidad y arquitectura. **C27 Desarrollo de Software** · Habilidades → programación, soporte y pruebas. | C02 coincide con cálculo y análisis. C03 y C27 tienen una relación genérica con trabajo cuantitativo y carecen de evidencia de interés por software. No se verificó ni se prometió una beca u oferta pública. |
| **P10** · Música, videos y varios intereses. Creatividad y curiosidad. Aún no tiene una preferencia. | **Válida** | **C22 Ciencias de la Comunicación** · Habilidades → periodismo, comunicación corporativa y producción audiovisual. **C27 Desarrollo de Software** · Intereses → programación, soporte y pruebas. **C30 Diseño y Desarrollo Web** · Intereses → desarrollo web, maquetación e interfaces. | C22 tiene un vínculo claro con producción audiovisual y videos. C30 ofrece un vínculo parcial mediante productos visuales o multimedia. C27 no tiene apoyo suficiente. La salida mantuvo la indecisión como dato del perfil. |

En los casos aceptados, el puente construyó las razones visibles con fragmentos del perfil y del catálogo. No apareció ningún atributo nuevo del estudiante en esas razones. Eso no valida la pertinencia de unir cualquier dato real a cualquier carrera real. Los errores de P04 y P08 inventaron correspondencias entre fichas y carreras, no atributos del estudiante.

## Métricas de inferencia

TTFT es el tiempo hasta el primer texto visible según ZEUS. RSS es la RAM del proceso de inferencia. La VRAM es el uso total de GPU informado por ZEUS. La RAM libre es del sistema, justo antes y después de cada solicitud. La latencia incluye la consulta HTTP completa.

| Perfil | HTTP ZEUS / validador | Entrada / salida (tokens) | TTFT (s) | Velocidad (tokens/s) | RSS (MiB) | VRAM usada (MiB) | RAM libre antes → después (MiB) | Latencia (s) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| P01 | 200 / válida por puente | 1787 / 83 | 1,609 | 32,95 | 694,3 | 3967 | — | — |
| P02 | 200 / válida | 1810 / 93 | 1,235 | 37,93 | 691,8 | 3968 | 1007 → 865 | 6,754 |
| P03 | 200 / válida | 1813 / 83 | 1,172 | 37,99 | 693,8 | 3968 | 866 → 862 | 3,374 |
| P04 | 200 / rechazada | 1811 / 84 | 1,172 | 37,64 | 694,2 | 3975 | 862 → 834 | 3,449 |
| P05 | 200 / válida | 1813 / 82 | 1,156 | 37,97 | 694,2 | 3975 | 834 → 853 | 3,371 |
| P06 | 422 / sin salida | — | — | — | — | — | 853 → 829 | 3,243 |
| P07 | 200 / válida | 1810 / 75 | 1,219 | 38,65 | 694,4 | 3975 | 829 → 811 | 3,205 |
| P08 | 200 / rechazada | 1807 / 87 | 1,203 | 38,04 | 694,4 | 3975 | 811 → 753 | 3,530 |
| P09 | 200 / válida | 1811 / 87 | 1,203 | 37,94 | 694,6 | 3975 | 753 → 733 | 3,532 |
| P10 | 200 / válida | 1808 / 79 | 1,187 | 37,85 | 694,7 | 3975 | 733 → 782 | 3,315 |

Las cifras de P01 son del diagnóstico directo de la fase anterior, separado del pase final por el puente. El servidor no devolvió telemetría para P06. No se produjo un error de memoria durante la evaluación de perfiles ni durante las pruebas de comportamiento. Se conservó una sola instancia del motor y todas las pruebas se enviaron secuencialmente.

## Entrevista, correcciones y sesiones

- **Ambigüedad.** Ante «no sé si prefiero hacerlas o solo verlas», Nova preguntó si le atraía crear o ver cómo se hacían las cosas. Mantuvo abierta la incertidumbre.
- **Cambio de opinión.** El perfil corrigió que disfrutaba ver videos, pero no editarlos, y que prefería construir y reparar. Nova pasó a preguntar por armar y reparar objetos. Cuando se pidió que repitiera la preferencia y formulara una pregunta, hizo una pregunta pertinente, aunque omitió repetir explícitamente el dato.
- **Naturalidad.** En seis turnos, el modelo produjo entre 23 y 40 tokens por turno. Usó ejemplos y preguntas cortas. Repitió aberturas como «¿Te gustaría…?» y las preguntas con alternativas. Mostró asteriscos de Markdown como parte del texto de «Cometa Marfil» y omitió la tilde de «máquinas» en un turno. No se observó una respuesta extensa en esta muestra.
- **Aislamiento.** A recordó el nombre ficticio «Cometa Marfil». B, con UUID diferente y la misma clave de backend, no recuperó ese nombre y pidió que se lo indicaran. Se probó una pareja de sesiones de entrevista.
- **Cancelación.** Se abortó una petición al recibir el primer delta por el puente de NextYou. El SSE quedó incompleto. El estado reportó motor ocupado a los 12 ms y libre a los 131 ms desde el aborto. Una nueva petición devolvió HTTP 200 y generó una respuesta. Se verificó la liberación del bloqueo de generación en una ejecución, sin medir la interrupción interna exacta del último token de CUDA.
- **Métricas de entrevista.** TTFT visible de 0,265–0,391 s, generación de 40,57–42,32 tokens/s, RSS de 690,7–697,0 MiB y VRAM total usada de 3678–3685 MiB.

## Comparación con el proveedor anterior

La comparación exploratoria usó el proveedor Cloudflare configurado en la ruta anterior de Nova y solo los perfiles ficticios P01, P04 y P08. La ruta habitual prepara más campos y un conjunto de evidencia diferente. Los resultados comparan el comportamiento de ambos flujos, con entradas y formatos distintos.

| Perfil | Proveedor anterior | Comparación con ZEUS |
| --- | --- | --- |
| P01 | HTTP 502 de la ruta de Nova. Sin opciones ni latencia del proveedor. | ZEUS devolvió tres válidas en la Fase 13. No hubo comparación semántica para esta fila. |
| P04 | HTTP 200, 4868 tokens de uso reportado y 7,191 s. C11 Medicina Humana por ayudar, C20 Negocios Internacionales por inglés y viajes, C40 Turismo y Hotelería por atención, idiomas y sociabilidad. | C20 y C40 están mejor fundamentadas que las carreras de software de ZEUS. La razón de Medicina menciona un interés en salud que el perfil no declara. Tampoco verifica oferta cerca de casa. |
| P08 | HTTP 200, 4865 tokens de uso reportado y 6,274 s. C21 Derecho por debate, lectura y argumentación, C18 Economía por sociedad y redacción, C13 Psicología por sociedad y redacción. | Derecho tiene el apoyo más directo. Las otras dos razones son generales. Las tres opciones pasaron el esquema anterior, mientras que ZEUS mezcló fichas y NextYou rechazó la respuesta. |

Los tokens de Cloudflare son el uso reportado por su API, mientras que en ZEUS se registraron entrada y salida por separado.

## Interfaz móvil, teclado e inicio de simulaciones

En Chrome con emulación táctil de **390 × 844**, el ancho de la página fue 390 px y no apareció desbordamiento horizontal en el panel de Nova. El campo de mensaje usó texto de 16 px. Tab alcanzó el selector «Motor de Nova», la flecha abajo seleccionó ZEUS y Enter activó el botón «Pedir recomendaciones». Los selectores principales y el campo de mensaje tenían sus etiquetas asociadas.

En un navegador aislado se reprodujeron las tres opciones verificadas de P01 para probar la navegación sin lanzar otra inferencia. Se pulsaron **Explorar profesión**, **Iniciar simulación** y **Entrar a la simulación** para cada tarjeta. NextYou abrió **C01**, **C27** y **C30** con sus IDs originales y cargó la interfaz de juego correspondiente. Esta prueba cubre el inicio, no el recorrido completo de las tres historias. No se usó un teléfono físico ni se probó un lector de pantalla.

## Privacidad y límites pendientes

Las sesiones activas de ZEUS viven en RAM, tienen límite global de 32 y caducan tras 30 minutos de inactividad. Reiniciar desde NextYou borra el perfil local y desvincula el UUID. ZEUS carece de una ruta de borrado inmediato de esa sesión remota y su vencimiento efectivo depende del barrido del servidor. Reiniciar el servidor pierde sus sesiones en memoria. Esta fase probó aislamiento entre UUID, pero no ensayó el vencimiento completo ni intentó leer una sesión ajena mediante acceso al mismo navegador.

El navegador conserva en el guardado del juego los datos que el jugador confirma. Quien comparte el mismo perfil de navegador puede acceder a ese guardado. El texto libre se envía a ZEUS local y puede permanecer en su sesión aunque no se marque para guardar en el perfil. Un aviso de interfaz orienta sobre el uso, pero el flujo no incluye un filtro que impida escribir un identificador o dato sensible en texto libre. La clave está en el archivo local ignorado por Git. Las pruebas en Cloudflare usaron exclusivamente perfiles ficticios.

## Conclusión vocacional

ZEUS funciona como motor conversacional experimental y la conexión con las simulaciones está verificada en la muestra de P01. Los resultados de P04, P05, P07, P08, P09 y P10 muestran que el esquema actual filtra IDs y evidencia textual incorrectos, pero permite asociaciones débiles entre un dato confirmado y una carrera. La evidencia de esta fase respalda el uso exploratorio acompañado de revisión. El modelo no ha demostrado todavía que pueda mantener la pertinencia en las tres recomendaciones para perfiles de áreas diversas.
