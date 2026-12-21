# Tasks — KFES Agent

> Lista de tareas verificables. Marca cada una como ✅ cuando esté completada.

---

## Fase 0: Preparación del entorno

- [X] **0.1** Crear `.gitignore` con: `.env`, `__pycache__/`, `*.pyc`, `*.pyo`, `.DS_Store`
- [X] **0.2** Crear `.env.example` con:
  ```
  GROQ_API_KEY=
  GROQ_MODEL=llama-3.3-70b-versatile
  ```
- [X] **0.3** Crear directorio `api/` con `api/__init__.py` vacío
- [X] **0.4** Ejecutar `uv add fastapi uvicorn openai python-dotenv httpx` y verificar instalación

---

## Fase 1: API REST — Persistencia CSV

### 1.1 Módulo CSV helper (`api/csv_helper.py`)

- [X] **1.1.1** Definir constantes: `CSV_FILENAME = "products.csv"`, `SEMILLA_FILENAME = "inventario_kfes.csv"`
- [X] **1.1.2** Definir columnas del CSV: `product_id`, `sku`, `name`, `quantity`, `unit`, `store_id`, `stock_minimo`
- [X] **1.1.3** Implementar `read_products() → list[dict]` que lea el CSV y devuelva lista de diccionarios
- [X] **1.1.4** Implementar `write_products(products: list[dict])` que sobrescriba el CSV completo con cabeceras
- [X] **1.1.5** Implementar `generar_product_id(products: list[dict]) → int` (máximo ID actual + 1)
- [X] **1.1.6** Manejar error si el CSV existe pero está corrupto (formato inesperado) → lanzar excepción

### 1.2 Migración semilla

- [X] **1.2.1** Implementar `migrar_desde_semilla()` que:
  - Lee `inventario_kfes.csv`
  - Normaliza decimales (coma → punto) en campos numéricos
  - Mapea columnas: `Tienda → store_id`, `Código (SKU) → sku`, `Producto → name`, `Stock actual → quantity`, `Unidad → unit`, `Stock mínimo → stock_minimo`
  - Escribe `products.csv` con la nueva estructura
- [X] **1.2.2** Ejecutar migración automática al importar el módulo si `products.csv` no existe
- [X] **1.2.3** Si `inventario_kfes.csv` no existe y `products.csv` tampoco, crear CSV vacío con cabeceras

### 1.3 Modelos Pydantic (`api/schemas.py`)

- [X] **1.3.1** Definir `ProductoBase(BaseModel)`: `sku: str`, `name: str`, `quantity: float`, `unit: str`, `store_id: str`
- [X] **1.3.2** Definir `ProductoCreate(ProductoBase)` con validación: `quantity >= 0`, `name` no vacío
- [X] **1.3.3** Definir `ProductoUpdate(BaseModel)`: `delta: int` con validación: `delta != 0`
- [X] **1.3.4** Definir `ProductoOut(BaseModel)`: `product_id: int`, `sku: str`, `name: str`, `quantity: float`, `unit: str`, `store_id: str`
- [X] **1.3.5** Definir `ProductoAlerta(ProductoOut)`: añadir campo `stock_minimo: float`

---

## Fase 2: API REST — Endpoints

### 2.1 GET `/inventory`

- [X] **2.1.1** Endpoint devuelve lista completa de productos con código 200
- [X] **2.1.2** Endpoint acepta query param `store_id` y filtra por tienda
- [X] **2.1.3** Endpoint devuelve 500 si hay error de lectura de CSV

### 2.2 POST `/inventory`

- [X] **2.2.1** Endpoint crea producto con campos mínimos: `name`, `quantity`, `unit`
- [X] **2.2.2** Endpoint acepta campos adicionales: `sku`, `store_id`
- [X] **2.2.3** Endpoint asigna `product_id` autoincremental
- [X] **2.2.4** Endpoint devuelve 201 con el producto creado
- [X] **2.2.5** Endpoint devuelve 400 si faltan campos obligatorios
- [X] **2.2.6** Endpoint devuelve 400 si `quantity` es negativo
- [X] **2.2.7** Endpoint devuelve 409 si ya existe producto con mismo `name` + `store_id`
- [X] **2.2.8** Endpoint devuelve 500 si hay error de escritura

### 2.3 PATCH `/inventory/{product_id}`

- [X] **2.3.1** Endpoint actualiza stock sumando `delta`
- [X] **2.3.2** Endpoint acepta delta positivo (entrada) y negativo (salida)
- [X] **2.3.3** Endpoint devuelve 200 con el producto actualizado
- [X] **2.3.4** Endpoint devuelve 400 si `delta` es 0 o no es numérico
- [X] **2.3.5** Endpoint devuelve 400 si la operación resulta en stock negativo
- [X] **2.3.6** Endpoint devuelve 404 si `product_id` no existe
- [X] **2.3.7** Endpoint devuelve 500 si hay error de lectura/escritura

### 2.4 GET `/inventory/alerts`

- [X] **2.4.1** Endpoint devuelve productos donde `quantity <= stock_minimo`
- [X] **2.4.2** Endpoint acepta query param `store_id` para filtrar por tienda
- [X] **2.4.3** Endpoint devuelve 200 con array (puede ser vacío si no hay alertas)
- [X] **2.4.4** Endpoint devuelve 500 si hay error de lectura

### 2.5 Middleware de errores

- [X] **2.5.1** Manejador para errores 400 con formato `{"detail": "mensaje"}`
- [X] **2.5.2** Manejador para errores 404 con formato `{"detail": "mensaje"}`
- [X] **2.5.3** Manejador para errores 409 con formato `{"detail": "mensaje"}`
- [X] **2.5.4** Manejador global 500 con formato `{"detail": "Error interno del servidor"}`

---

## Fase 3: API REST — Pruebas de endpoints

- [X] **3.1** Probar `GET /inventory` → verificar listado completo
- [X] **3.2** Probar `GET /inventory?store_id=kfes - Plaza España` → solo esa tienda
- [X] **3.3** Probar `POST /inventory` con datos válidos → 201, producto creado
- [X] **3.4** Probar `POST /inventory` sin `name` → 400
- [X] **3.5** Probar `POST /inventory` con `quantity` negativa → 400
- [X] **3.6** Probar `POST /inventory` duplicado (mismo name + store_id) → 409
- [X] **3.7** Probar `PATCH /inventory/1` con delta=+5 → 200, stock aumentado
- [X] **3.8** Probar `PATCH /inventory/1` con delta=-3 → 200, stock disminuido
- [X] **3.9** Probar `PATCH /inventory/1` con delta mayor que stock → 400
- [X] **3.10** Probar `PATCH /inventory/9999` (ID inexistente) → 404
- [X] **3.11** Probar `GET /inventory/alerts` → verifica productos con stock <= stock_minimo
- [X] **3.12** Probar `GET /inventory/alerts?store_id=...` → filtrado por tienda
- [X] **3.13** Probar persistencia: modificar stock, reiniciar Uvicorn, GET /inventory → cambios intactos

---

## Fase 4: Agente — Cliente LLM y configuración

### 4.1 Variables de entorno

- [X] **4.1.1** Importar `dotenv` y cargar `.env` al inicio de `agent.py`
- [X] **4.1.2** Leer `GROQ_API_KEY` de entorno
- [X] **4.1.3** Leer `GROQ_MODEL` de entorno (con valor por defecto)
- [X] **4.1.4** Si `GROQ_API_KEY` no está definida, mostrar error y salir

### 4.2 Cliente OpenAI

- [X] **4.2.1** Configurar `openai.OpenAI(api_key=..., base_url="https://api.groq.com/openai/v1")`
- [X] **4.2.2** Verificar que el cliente se crea sin errores

### 4.3 Estructura base del agente

- [X] **4.3.1** Mostrar mensaje de bienvenida al iniciar el agente
- [X] **4.3.2** Bucle de input del usuario (prompt tipo `> ` o `Tú: `)
- [X] **4.3.3** Enviar mensaje al LLM y mostrar respuesta
- [X] **4.3.4** Comando `salir` / `exit` / `quit` termina el bucle limpiamente

---

## Fase 5: Agente — Definición de herramientas (tools)

### 5.1 Herramienta `get_inventory`

- [X] **5.1.1** Definir JSON schema de la herramienta (name, description, parameters)
- [X] **5.1.2** Implementar función `ejecutar_get_inventory(store_id=None)` que hace GET a la API
- [X] **5.1.3** Si `store_id` es proporcionado, pasarlo como query param
- [X] **5.1.4** Devolver resultado JSON como texto

### 5.2 Herramienta `create_product`

- [X] **5.2.1** Definir JSON schema (name, description, parameters: sku, name, quantity, unit, store_id)
- [X] **5.2.2** Implementar función `ejecutar_create_product(sku, name, quantity, unit, store_id)` que hace POST a la API
- [X] **5.2.3** Devolver resultado JSON como texto

### 5.3 Herramienta `update_stock`

- [X] **5.3.1** Definir JSON schema (name, description, parameters: product_id, delta)
- [X] **5.3.2** Implementar función `ejecutar_update_stock(product_id, delta)` que hace PATCH a la API
- [X] **5.3.3** Devolver resultado JSON como texto

### 5.4 Herramienta `get_low_stock_alerts`

- [X] **5.4.1** Definir JSON schema (name, description, parameters: store_id opcional)
- [X] **5.4.2** Implementar función `ejecutar_get_low_stock_alerts(store_id=None)` que hace GET a la API
- [X] **5.4.3** Devolver resultado JSON como texto

### 5.5 Herramienta `check_weekly_stock`

- [X] **5.5.1** Definir JSON schema (name, description, parameters: store_id opcional)
- [X] **5.5.2** Implementar función que obtiene inventario vía API
- [X] **5.5.3** Comparar `quantity` vs `Salidas (consumo)` del archivo semilla
- [X] **5.5.4** Si no hay datos de consumo, informar que no es posible calcular
- [X] **5.5.5** Devolver resultado formateado como texto

---

## Fase 6: Agente — Bucle de ejecución completo

### 6.1 Historial en memoria

- [X] **6.1.1** Inicializar lista vacía `messages = []`
- [X] **6.1.2** Al recibir mensaje del usuario, añadir `{"role": "user", "content": mensaje}`
- [X] **6.1.3** Al recibir respuesta del LLM, añadir al historial
- [X] **6.1.4** Al ejecutar tool, añadir llamada y resultado al historial

### 6.2 Bucle de tool calling

- [X] **6.2.1** Enviar historial + tools al LLM
- [X] **6.2.2** Si respuesta tiene `tool_calls`, extraer nombre y argumentos
- [X] **6.2.3** Ejecutar la función de herramienta correspondiente
- [X] **6.2.4** Añadir resultado como mensaje `tool` al historial
- [X] **6.2.5** Repetir hasta que el LLM responda sin `tool_calls`
- [X] **6.2.6** Mostrar respuesta final al usuario
- [X] **6.2.7** Soportar múltiples tool calls en una misma interacción

### 6.3 Manejo de errores HTTP

- [X] **6.3.1** Si la API devuelve código HTTP de error (4xx, 5xx), capturarlo
- [X] **6.3.2** Pasar el mensaje de error de la API al historial como texto descriptivo
- [X] **6.3.3** No afirmar que una operación se realizó si la API la rechazó

### 6.4 Comando de salida

- [X] **6.4.1** Si el usuario escribe `salir`, `exit` o `quit`, mostrar despedida y terminar
- [X] **6.4.2** Capturar Ctrl+C para terminar limpiamente

---

## Fase 7: Agente — Registro de conversación

### 7.1 Módulo `conversation_logger.py`

- [X] **7.1.1** Definir columnas: `actor`, `message`, `tool_call`, `timestamp`
- [X] **7.1.2** Implementar `log_event(actor: str, message: str, tool_call: str = "")`
- [X] **7.1.3** Escribir en modo `a+` (append), creando el archivo si no existe
- [X] **7.1.4** Escribir cabecera solo si el archivo está vacío
- [X] **7.1.5** Formato timestamp: ISO 8601 (`datetime.now(timezone.utc).isoformat()`)

### 7.2 Integrar logger en el bucle del agente

- [X] **7.2.1** Al recibir mensaje del usuario: `log_event("user", mensaje, "")`
- [X] **7.2.2** Al llamar a una herramienta: `log_event("tool", args, nombre_herramienta)`
- [X] **7.2.3** Al recibir resultado de herramienta: `log_event("tool", resultado, nombre_herramienta)`
- [X] **7.2.4** Al responder al usuario: `log_event("agent", respuesta, "")`
- [X] **7.2.5** Verificar que el archivo no se sobrescribe entre sesiones

---

## Fase 8: Integración y pruebas finales

- [ ] **8.1** Prueba: "¿Qué productos tenemos?" → usa `get_inventory`, muestra resultados
- [ ] **8.2** Prueba: "¿Qué hay en Plaza España?" → filtra por store_id
- [ ] **8.3** Prueba: "Llegaron 10 kg de café a Plaza España" → `update_stock` con delta +10
- [ ] **8.4** Prueba: "Vendimos 5 croissants en Plaza Ramón y Cajal" → `update_stock` con delta -5
- [ ] **8.5** Prueba: "Registra 20 uds de brownies en Plaza España" → `create_product`
- [ ] **8.6** Prueba: "¿Qué productos están por agotarse?" → `get_low_stock_alerts`
- [ ] **8.7** Prueba: "¿Tenemos suficiente para la semana?" → `check_weekly_stock`
- [ ] **8.8** Prueba: "Vendimos café" (sin tienda, existe en ambas) → el agente pregunta
- [ ] **8.9** Prueba: "¿Hay leche de coco?" (producto inexistente) → informa que no existe
- [ ] **8.10** Prueba: Intentar vender más stock del disponible → agente comunica error de API
- [ ] **8.11** Prueba: Preguntar por café, luego "¿y en la otra tienda?" → mantiene contexto
- [X] **8.12** Verificar `conversation_log.csv`: tiene registros con `user`, `agent`, `tool`, y no se sobrescribe entre sesiones
- [X] **8.13** Verificar `conversation_log.csv`: formato timestamp ISO 8601 correcto
- [X] **8.14** Verificar que no hay imports de LangChain, LlamaIndex ni AutoGen en `agent.py`
- [X] **8.15** Verificar que `agent.py` no escribe directamente en `products.csv`
- [X] **8.16** Verificar que no hay `GROQ_API_KEY` hardcodeada en ningún `.py`

---

## Totales

| Fase | Tareas |
|---|---|
| Fase 0 | 4 |
| Fase 1 | 14 |
| Fase 2 | 19 |
| Fase 3 | 13 |
| Fase 4 | 7 |
| Fase 5 | 14 |
| Fase 6 | 13 |
| Fase 7 | 9 |
| Fase 8 | 16 |
| **Total** | **109 tareas verificables** |

---

## Contraste final contra `specs.md`

### Implementado y verificado

- [X] D1-D8: SKU secundario, consultas globales/por tienda, umbrales por producto, migración, stock semanal, coincidencia parcial y decimales normalizados.
- [X] API: persistencia, los cuatro endpoints obligatorios, filtros, duplicados, stock negativo, alertas y errores `detail`.
- [X] Migración: `inventario_kfes.csv` crea `products.csv` con 28 registros al arrancar.
- [X] Agente: Groq/OpenAI, cinco herramientas, bucle manual de tool calling, historial en memoria y registro append-only.
- [X] Restricciones: sin LangChain/LlamaIndex/AutoGen, sin escritura directa del agente sobre `products.csv` y sin clave hardcodeada.
- [X] Persistencia: una modificación sobrevivió al reinicio de Uvicorn y fue restaurada.

### Pendiente de verificación externa

- [ ] Pruebas conversacionales 8.1-8.11 con respuestas reales de Groq, que requieren `GROQ_API_KEY` válida.
- [ ] Confirmación del modelo concreto disponible en la cuenta Groq configurada mediante `GROQ_MODEL`.

Las pruebas HTTP de API, migración, validaciones, persistencia, herramientas locales y registro sí quedaron verificadas.