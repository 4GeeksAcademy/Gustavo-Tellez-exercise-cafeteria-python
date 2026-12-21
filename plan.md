# Plan de implementación — KFES Agent

## Visión general

Construir un agente de IA conversacional para **KFES**, pequeña empresa de suministros para cafeterías con dos locales:
- **KFES – Plaza España**
- **KFES – Plaza Ramón y Cajal**

El sistema consta de dos componentes independientes: una **API REST** (FastAPI) que gestiona la persistencia del inventario en CSV, y un **agente de IA** (Groq) que conversa con Carla en una CLI.

---

## Fase 0: Preparación del entorno

| # | Tarea | Descripción | Archivos |
|---|---|---|---|
| 0.1 | Crear `.gitignore` | Incluir `.env`, `__pycache__/`, `*.pyc`, `*.pyo` | `.gitignore` |
| 0.2 | Crear `.env.example` | Template con `GROQ_API_KEY=` y `GROQ_MODEL=` (sin clave real) | `.env.example` |
| 0.3 | Crear carpeta `api/` con `__init__.py` | Para que el módulo sea importable | `api/__init__.py` |
| 0.4 | Instalar dependencias | `uv add fastapi uvicorn openai python-dotenv httpx` | — |

---

## Fase 1: API REST — Persistencia CSV

| # | Tarea | Descripción | Archivos |
|---|---|---|---|
| 1.1 | Módulo CSV helper | Funciones `read_products()` y `write_products()` que gestionan `products.csv` con cabeceras y autoincrement de `product_id` | `api/csv_helper.py` |
| 1.2 | Migración semilla | Al iniciar, si `products.csv` no existe, poblarlo desde `inventario_kfes.csv` normalizando decimales (coma → punto) e incluyendo campo `stock_minimo` | `api/csv_helper.py` |
| 1.3 | Modelos Pydantic | Schemas para producto (entrada, salida, actualización) con validaciones | `api/schemas.py` |

---

## Fase 2: API REST — Endpoints

| # | Tarea | Descripción | Archivos |
|---|---|---|---|
| 2.1 | `GET /inventory` | Listar todos los productos, con filtro opcional `store_id` | `api/app.py` |
| 2.2 | `POST /inventory` | Crear producto nuevo con validaciones (campos obligatorios, duplicados) | `api/app.py` |
| 2.3 | `PATCH /inventory/{product_id}` | Actualizar stock con delta. Validar que resultado no sea negativo y que el ID exista | `api/app.py` |
| 2.4 | `GET /inventory/alerts` | Listar productos donde `quantity <= stock_minimo`, con filtro opcional `store_id` | `api/app.py` |
| 2.5 | Middleware de errores | Manejador global para errores 400, 404, 409, 500 con formato `{"detail": "..."}` | `api/app.py` |

---

## Fase 3: API REST — Pruebas de endpoints

| # | Tarea | Descripción |
|---|---|---|
| 3.1 | Prueba de `GET /inventory` | Verificar listado completo y filtrado por tienda |
| 3.2 | Prueba de `POST /inventory` | Crear producto, rechazar inválidos, rechazar duplicados |
| 3.3 | Prueba de `PATCH /inventory/{id}` | Entrada (+delta), salida (-delta), stock negativo, ID inexistente |
| 3.4 | Prueba de `GET /inventory/alerts` | Verificar comparación con stock_minimo, filtro por tienda |
| 3.5 | Prueba de persistencia | Modificar stock, reiniciar Uvicorn, verificar que el cambio persiste |

---

## Fase 4: Agente — Cliente LLM y configuración

| # | Tarea | Descripción | Archivos |
|---|---|---|---|
| 4.1 | Cargar variables de entorno | Usar `python-dotenv` para leer `GROQ_API_KEY` y `GROQ_MODEL` | `agent.py` |
| 4.2 | Configurar cliente OpenAI | Apuntar `base_url` a `https://api.groq.com/openai/v1` con la API key | `agent.py` |
| 4.3 | Estructura base del agente | Bucle CLI básico: bienvenida, input del usuario, envío al LLM, mostrar respuesta | `agent.py` |

---

## Fase 5: Agente — Definición de herramientas (tools)

| # | Tarea | Descripción | Archivos |
|---|---|---|---|
| 5.1 | Herramienta `get_inventory` | Tool JSON schema + función que llama a `GET /inventory` con `store_id` opcional | `agent.py` |
| 5.2 | Herramienta `create_product` | Tool JSON schema + función que llama a `POST /inventory` | `agent.py` |
| 5.3 | Herramienta `update_stock` | Tool JSON schema + función que llama a `PATCH /inventory/{product_id}` | `agent.py` |
| 5.4 | Herramienta `get_low_stock_alerts` | Tool JSON schema + función que llama a `GET /inventory/alerts` | `agent.py` |
| 5.5 | Herramienta `check_weekly_stock` | Tool JSON schema + función que obtiene inventario y compara `quantity` vs `Salidas (consumo)` del semilla | `agent.py` |

---

## Fase 6: Agente — Bucle de ejecución completo

| # | Tarea | Descripción | Archivos |
|---|---|---|---|
| 6.1 | Implementar historial en memoria | Lista de mensajes con roles `user`, `assistant`, `tool` | `agent.py` |
| 6.2 | Implementar bucle de tool calling | Recibir mensaje → LLM → si hay tool_call → ejecutar HTTP → añadir resultado al historial → repetir | `agent.py` |
| 6.3 | Manejo de errores HTTP | Si la API devuelve error, pasarlo como texto al LLM, no inventar éxito | `agent.py` |
| 6.4 | Comando de salida | Detectar `salir`, `exit`, `quit` para terminar el bucle limpiamente | `agent.py` |

---

## Fase 7: Agente — Registro de conversación

| # | Tarea | Descripción | Archivos |
|---|---|---|---|
| 7.1 | Módulo `conversation_logger` | Función `log_event(actor, message, tool_call)` que escribe una fila en `conversation_log.csv` en modo append | `conversation_logger.py` |
| 7.2 | Integrar logger en el bucle | Registrar eventos de `user`, `tool` (llamada y resultado), `agent` (respuesta final) con timestamp ISO 8601 | `agent.py` |

---

## Fase 8: Integración y pruebas finales

| # | Tarea | Descripción |
|---|---|---|
| 8.1 | Prueba: consulta de inventario | "¿Qué productos tenemos?" → debe usar `get_inventory` |
| 8.2 | Prueba: consulta por tienda | "¿Qué hay en Plaza España?" → debe filtrar por store_id |
| 8.3 | Prueba: entrada de mercancía | "Llegaron 10 kg de café a Plaza España" → debe usar `update_stock` con delta positivo |
| 8.4 | Prueba: venta | "Vendimos 5 croissants en Plaza Ramón y Cajal" → debe usar `update_stock` con delta negativo |
| 8.5 | Prueba: producto nuevo | "Registra 20 uds de brownies en Plaza España" → debe usar `create_product` |
| 8.6 | Prueba: alertas de stock | "¿Qué productos están por agotarse?" → debe usar `get_low_stock_alerts` |
| 8.7 | Prueba: stock semanal | "¿Tenemos suficiente para la semana?" → debe usar `check_weekly_stock` |
| 8.8 | Prueba: ambigüedad | "Vendimos café" (sin tienda, existe en ambas) → debe preguntar |
| 8.9 | Prueba: producto inexistente | "¿Hay leche de coco?" → debe informar que no existe |
| 8.10 | Prueba: error de API | Intentar stock negativo → el agente debe comunicar el error |
| 8.11 | Prueba: contexto multi-turno | Preguntar por café, luego preguntar "¿y en la otra tienda?" → debe recordar la conversación |
| 8.12 | Verificar `conversation_log.csv` | Comprobar que tiene registros de los 3 actores y no se sobrescribe entre sesiones |

---

## Dependencias entre fases

```
Fase 0 ──► Fase 1 ──► Fase 2 ──► Fase 3
                    \
                     └──► Fase 4 ──► Fase 5 ──► Fase 6 ──► Fase 7
                                                          │
                                                    Fase 8 (todo junto)
```

- Las fases 3 y 4 pueden solaparse: mientras se prueba la API, se puede empezar el agente.
- La fase 8 requiere que todas las fases anteriores estén completas.

---

## Resumen

| Fase | Tareas | Archivos a crear/modificar |
|---|---|---|
| 0 — Preparación | 4 | `.gitignore`, `.env.example`, `api/__init__.py` |
| 1 — Persistencia CSV | 3 | `api/csv_helper.py`, `api/schemas.py` |
| 2 — Endpoints | 5 | `api/app.py` |
| 3 — Pruebas API | 5 | (pruebas manuales con curl) |
| 4 — Cliente LLM | 3 | `agent.py` |
| 5 — Herramientas | 5 | `agent.py` |
| 6 — Bucle agente | 4 | `agent.py` |
| 7 — Conversation log | 2 | `conversation_logger.py`, `agent.py` |
| 8 — Integración | 12 | (pruebas manuales) |

**Total: ~43 tareas** | **Archivos finales: ~9**