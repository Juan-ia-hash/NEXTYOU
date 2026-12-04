# Guía para un despliegue futuro de ZEUS en Linux

Esta guía describe una migración futura. El servidor de esta fase sigue en Windows y escucha solo en loopback. La ruta Linux no se probó.

## Componentes y preflight

- Linux con Python 3.12, un entorno virtual y dependencias Python fijadas a partir del entorno validado. El mínimo para arranque y protecciones incluye `psutil` y las dependencias importadas por los módulos locales. El soporte documental añade las bibliotecas de extracción según formatos. PyTorch y Transformers son necesarios para el encoder o rutas que los utilicen.
- Controlador NVIDIA compatible con la compilación CUDA de llama.cpp y `nvidia-smi` operativo. Compilar o instalar la revisión ya validada de llama.cpp para Linux y conservar la plantilla oficial del modelo. El motor probado en Windows fue b7757, revisión c945aaaef.
- Qwen3-4B-Instruct-2507 Q4_K_M en GGUF, manifiesto verificado y plantilla oficial. Almacenar pesos, bibliotecas y claves en un volumen persistente separado del proceso.
- Antes de Linux hay que parametrizar las rutas del ejecutable, sustituir `CREATE_NO_WINDOW` por el valor de plataforma y llevar el bloqueo `msvcrt.locking` a un bloqueo de archivo compatible, por ejemplo `flock`. La ruta Windows continúa operativa. Ejecutar pruebas de concurrencia, apagado y reinicio en el objetivo antes de llamarlo portable.

## Configuración operativa

Vincular el servicio a loopback desde un usuario sin privilegios. Configurar la ruta del manifiesto, el ejecutable Linux, el puerto, las bibliotecas, el archivo de hashes y la ruta opcional del catálogo en la unidad del servicio. Mantener los secretos en un almacén de credenciales del sistema y entregar una clave diferente por aplicación. `ZEUS_API_URL`, `ZEUS_API_KEY` y `ZEUS_MODEL` configuran el backend cliente de NextYou. Un despliegue remoto necesitará revisar la restricción local de ese puente, TLS, autenticación perimetral y autorización por aplicación antes de admitir tráfico. No se habilitó ninguna de esas rutas públicas.

Arranque validado en Windows desde la raíz de ZEUS:

```powershell
.\.venv-qlora\Scripts\python.exe -B scripts\phase8_web.py --phase9 --api-keys private\zeus-api.keys --nextyou-catalog "<ruta al catálogo autorizado>"
```

En Linux, una vez completada la adaptación, un supervisor como systemd debería enviar SIGINT o un mecanismo de cierre equivalente que ejecute el bloque de limpieza. Verificar que salga llama.cpp, desaparezcan los procesos hijos y se libere el bloqueo. Evitar un reinicio automático en bucle por falta de memoria. Configurar límites del proxy acordes a los 24 000 bytes de la API, tiempos que permitan transmitir SSE y una política de 429 sin cola ilimitada.

## Recursos y límites

La máquina de referencia dispone de 8 GB de RAM y una RTX 3050 de 6 GB. El modelo único con ventanas de 2048–4096 se midió en esa máquina. La VRAM muestreada en las fases anteriores fue aproximadamente 3,6–4,0 GiB de uso total y el RSS del motor aproximadamente 0,7 GiB. Para un piloto Linux, 16 GB de RAM y 8 GB de VRAM son una hipótesis conservadora de planificación, pendiente de medición en el equipo objetivo. Mantener una generación simultánea. No cargar el encoder y el generador a la vez hasta verificar margen suficiente. Medir RAM del sistema, pico de VRAM, latencia y carga durante solicitudes mixtas. Los límites y la política de datos están en [ZEUS_API_ALPHA.md](ZEUS_API_ALPHA.md).
