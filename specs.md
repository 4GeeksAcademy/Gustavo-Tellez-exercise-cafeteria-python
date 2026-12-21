# KFES — Especificaciones del sistema (specs.md)

## 1. Descripción general

**KFES** es una pequeña empresa familiar dedicada a la venta de suministros para cafeterías, con dos establecimientos físicos:
- **KFES – Plaza España**
- **KFES – Plaza Ramón y Cajal**

Carla, la propietaria, necesita un sistema inteligente de gestión de inventario con el que pueda conversar en lenguaje natural, sin depender de hojas de cálculo ni paneles de control complejos.

El sistema consta de dos componentes independientes:
1. **API REST** (FastAPI) — gestiona los datos del inventario con persistencia en CSV.
2. **Agente de IA** — conversa con Carla en una CLI y utiliza la API como intermediaria para consultar y modificar el inventario.

## 2. Objetivo del sistema

Construir un agente de IA conversacional que permita a Carla gestionar el inventario de las dos tiendas de KFES mediante mensajes en lenguaje natural, sin necesidad de intervención manual sobre archivos ni paneles de control.

## 3. Alcance y exclusiones

### Incluido
- Consulta del inventario completo.
- Consulta de productos concretos por nombre o SKU.
- Registro de productos nuevos.
- Registro de entradas de mercancía (incremento de stock).
- Registro de ventas o salidas (decremento de stock).
- Consulta de alertas de stock bajo con umbral configurable por producto.
- Identificación de la tienda a la que pertenece cada producto.
- Persistencia del inventario en archivo CSV.
- Registro append-only de la conversación en CSV.
- Interfaz CLI para la interacción del usuario.
- Mantenimiento del contexto de conversación en memoria durante la sesión.
- Consulta de disponibilidad de stock para cubrir una semana.

### Excluido
- Interfaz web o gráfica.
- Transferencia de mercancía entre tiendas.
- Gestión de pedidos a proveedores.
- Integración con sistemas externos (ERP, TPV, etc.).
- Autenticación de usuarios ni permisos diferenciados.

## 4. Arquitectura general

```
┌─────────────────────────────────────────────────────┐
│                    USUARIO (CLI)                      │
│                    (Carla / terminal)                 │
└──────────────────────┬──────────────────────────────┘
                       │ lenguaje natural
                       ▼
┌─────────────────────────────────────────────────────┐
│                    agent.py                           │
│  ┌──────────┐   ┌──────────────────────────────────┐ │
│  │ Historial │   │   Bucle agente (manual)          │ │
│  │ en memoria│   │   1. Observar                    │ │
│  └──────────┘   │   2. Pensar → Groq LLM           │ │
│                 │   3. Actuar → HTTP a API          │ │
│                 │   4. Actualizar historial          │ │
│                 │   5. Repetir hasta respuesta       │ │
│                 └──────────────────────────────────┘ │
└──────────────────────┬──────────────────────────────┘
                       │ HTTP (requests)
                       ▼
┌─────────────────────────────────────────────────────┐
│                 api/app.py (FastAPI)                  │
│                                                       │
│  GET    /inventory              → inventario completo │
│  POST   /inventory              → crear producto      │
│  PATCH  /inventory/{product_id} → actualizar stock    │
│  GET    /inventory/alerts       → stock bajo          │
│                                                       │
│               ┌─────────────────────┐                │
│               │  products.csv       │                │
│               │  (persistencia)     │                │
│               └─────────────────────┘                │
└─────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────┐
│               conversation_log.csv                    │
│               (registro append-only)                  │
└─────────────────────────────────────────────────────┘
```

### Flujo de datos
1. Carla escribe un mensaje en la CLI.
2. `agent.py` envía el mensaje + herramientas disponibles al LLM (Groq).
3. El LLM decide si necesita llamar a una herramienta o responder directamente.
4. Si el LLM solicita una herramienta, el agente ejecuta la llamada HTTP correspondiente a la API.
5. El resultado se incorpora al historial y se vuelve a consultar al LLM.
6. Cuando el LLM responde sin solicitar herramientas, el agente muestra la respuesta a Carla.

## 5. Tecnologías y dependencias

### Tecnologías

| Componente | Tecnología | Versión / Observaciones |
|---|---|---|
| Lenguaje | Python | 3.10+ |
| Framework API | FastAPI | — |
| Servidor API | Uvicorn | — |
| Cliente HTTP (agente) | `httpx` o `requests` | — |
| SDK LLM | `openai` | SDK compatible con la API de Groq |
| Variables de entorno | `python-dotenv` | — |
| Persistencia | CSV (módulo `csv` estándar) | — |

### Dependencias (para `uv add`)

```
fastapi
uvicorn
openai
python-dotenv
httpx
```

### Proveedor LLM

- **Groq** es el proveedor del modelo de lenguaje.
- La conexión se realiza mediante el SDK `openai`, configurando `base_url` al endpoint de Groq.
- Variables de entorno requeridas:

| Variable | Descripción | Ejemplo |
|---|---|---|
| `GROQ_API_KEY` | Clave de API de Groq | `gsk_...` |
| `GROQ_MODEL` | Modelo a utilizar | `llama-3.3-70b-versatile` |

### Archivo `.env`

- Debe contener las variables anteriores.
- Debe incluirse en `.gitignore`.
- Nunca debe subirse al repositorio.

## 6. Requisitos funcionales de la API

La API se implementa en `api/app.py` y expone cuatro endpoints obligatorios.

### 6.1. GET `/inventory`

| Atributo | Valor |
|---|---|
| Propósito | Obtener el listado completo del inventario. |
| Método | GET |
| Ruta | `/inventory` |
| Parámetros | Opcionalmente acepta `store_id` (string) como query param para filtrar por tienda. |

**Respuesta exitosa (200):**

```json
[
  {
    "product_id": 1,
    "sku": "CAF-001",
    "name": "Café en grano natural 1 kg",
    "quantity": 6,
    "unit": "kg",
    "store_id": "kfes - Plaza España"
  },
  {
    "product_id": 2,
    "sku": "CAF-001",
    "name": "Café en grano natural 1 kg",
    "quantity": 3,
    "unit": "kg",
    "store_id": "kfes - Plaza Ramón y Cajal"
  }
]
```

**Errores:** 500 — error interno de lectura del CSV.

### 6.2. POST `/inventory`

| Atributo | Valor |
|---|---|
| Propósito | Registrar un producto nuevo en el inventario. |
| Método | POST |
| Ruta | `/inventory` |
| Cuerpo (JSON) | `{"sku": "...", "name": "...", "quantity": N, "unit": "...", "store_id": "..."}` |

**Campos mínimos obligatorios:** `name`, `quantity`, `unit`.

**Campos adicionales:** `sku` (código identificador del producto), `store_id` (tienda).

**Respuesta exitosa (201):**

```json
{
  "product_id": 29,
  "sku": "NVO-001",
  "name": "Nuevo producto",
  "quantity": 10,
  "unit": "ud",
  "store_id": "kfes - Plaza España"
}
```

**Errores:**
- **400** — datos inválidos (faltan campos obligatorios, cantidad negativa, unidad vacía).
- **409** — conflicto: el producto con ese nombre y tienda ya existe.
- **500** — error de escritura del CSV.

### 6.3. PATCH `/inventory/{product_id}`

| Atributo | Valor |
|---|---|
| Propósito | Actualizar las existencias mediante un incremento o decremento. |
| Método | PATCH |
| Ruta | `/inventory/{product_id}` |
| Cuerpo (JSON) | `{"delta": N}` donde N es entero. Positivo = entrada, negativo = salida. |

**Comportamiento:**
- Si `delta > 0`: se suma a la cantidad actual (entrada de mercancía).
- Si `delta < 0`: se resta a la cantidad actual (venta, salida o merma).

**Validaciones:**
- `delta` debe ser un número entero distinto de cero.
- El resultado (`quantity + delta`) no debe ser negativo. Si lo fuera, se rechaza la operación.

**Respuesta exitosa (200):**

```json
{
  "product_id": 1,
  "sku": "CAF-001",
  "name": "Café en grano natural 1 kg",
  "quantity": 9,
  "unit": "kg",
  "store_id": "kfes - Plaza España",
  "delta": 3
}
```

**Errores:**
- **400** — `delta` inválido (no numérico, cero, o resulta en stock negativo).
- **404** — `product_id` no encontrado.
- **500** — error de lectura/escritura del CSV.

### 6.4. GET `/inventory/alerts`

| Atributo | Valor |
|---|---|
| Propósito | Consultar productos con stock por debajo de su umbral mínimo. |
| Método | GET |
| Ruta | `/inventory/alerts` |
| Parámetros | `store_id` (string, opcional) para filtrar por tienda. |

**Comportamiento:**
- Devuelve los productos cuyo `quantity` es menor o igual a su `stock_minimo` individual.
- El umbral es **configurable por producto** mediante el campo `stock_minimo` en el CSV.
- Opcionalmente, se puede filtrar por tienda.

**Respuesta exitosa (200):**

```json
[
  {
    "product_id": 3,
    "sku": "LEC-001",
    "name": "Leche entera brik 1 L",
    "quantity": 16,
    "unit": "L",
    "store_id": "kfes - Plaza España",
    "stock_minimo": 18
  },
  {
    "product_id": 15,
    "sku": "CAF-001",
    "name": "Café en grano natural 1 kg",
    "quantity": 3,
    "unit": "kg",
    "store_id": "kfes - Plaza Ramón y Cajal",
    "stock_minimo": 4
  }
]
```

**Errores:** 500 — error interno.

### 6.5. Contrato general de errores

Todos los errores devuelven:

```json
{
  "detail": "Mensaje descriptivo del error"
}
```

Los códigos HTTP se corresponden con la naturaleza del error:
- **400** — errores de validación de datos de entrada.
- **404** — recurso no encontrado.
- **409** — conflicto (producto duplicado).
- **422** — error de validación del esquema JSON.
- **500** — errores internos del servidor (lectura/escritura CSV, errores inesperados).

## 7. Requisitos de persistencia

### Archivo CSV del inventario

- **Nombre:** `products.csv` (según especificación del enunciado base).
- **Ubicación:** raíz del proyecto.
- **Responsabilidad:** solo la API lee y escribe este archivo. El agente no debe modificarlo directamente.

### Estructura de columnas

| Columna | Tipo | Descripción |
|---|---|---|
| `product_id` | int | Identificador único del registro. Autoincremental. |
| `sku` | str | Código identificador del producto (ej. CAF-001). |
| `name` | str | Nombre del producto. |
| `quantity` | int/float | Cantidad disponible. |
| `unit` | str | Unidad de medida (kg, ud, L, paq, etc.). |
| `store_id` | str | Identificador de la tienda. |

### Reglas del inventario

- Cada registro tiene un `product_id` único.
- Un mismo producto (mismo SKU) puede aparecer en ambas tiendas como registros independientes.
- Las cantidades de cada tienda se gestionan de forma independiente.
- No se suman cantidades con unidades de medida diferentes.

### Migración inicial de datos

El proyecto cuenta con el archivo `inventario_kfes.csv` que contiene los datos reales de KFES (28 registros: 14 por tienda).

**Decisión adoptada:** al arrancar la API por primera vez, si `products.csv` no existe, la API lo crea y lo puebla automáticamente a partir de `inventario_kfes.csv`, normalizando el formato decimal (coma → punto).

### Gestión de errores de persistencia

- Si el CSV no existe al arrancar y no hay archivo semilla, la API lo crea con la cabecera correspondiente y devuelve listados vacíos.
- Si el CSV está corrupto o tiene un formato inesperado, la API devuelve un error 500 con mensaje descriptivo.
- Las operaciones de escritura deben ser atómicas en la medida de lo posible (escribir completo, no línea a línea).

## 8. Requisitos funcionales del agente

### Archivo principal

`agent.py`

### Herramientas (tools)

El agente debe definir las siguientes herramientas para que el LLM las utilice. Cada herramienta debe tener:

- `name`: nombre identificativo.
- `description`: descripción clara de su finalidad.
- `parameters`: parámetros definidos y tipados (formato JSON Schema).

#### Herramienta: `get_inventory`

| Atributo | Valor |
|---|---|
| `name` | `get_inventory` |
| `description` | Obtiene el inventario completo. Puede filtrar por tienda. |
| `parameters` | `store_id` (string, opcional): nombre de la tienda para filtrar. |

#### Herramienta: `create_product`

| Atributo | Valor |
|---|---|
| `name` | `create_product` |
| `description` | Registra un producto nuevo en el inventario. |
| `parameters` | `sku` (string, obligatorio), `name` (string, obligatorio), `quantity` (number, obligatorio), `unit` (string, obligatorio), `store_id` (string, obligatorio) |

#### Herramienta: `update_stock`

| Atributo | Valor |
|---|---|
| `name` | `update_stock` |
| `description` | Actualiza el stock de un producto mediante un delta. Usar delta positivo para entradas y delta negativo para salidas/ventas. |
| `parameters` | `product_id` (integer, obligatorio), `delta` (integer, obligatorio) |

#### Herramienta: `get_low_stock_alerts`

| Atributo | Valor |
|---|---|
| `name` | `get_low_stock_alerts` |
| `description` | Consulta los productos con stock por debajo de su umbral mínimo. Puede filtrar por tienda. |
| `parameters` | `store_id` (string, opcional): nombre de la tienda para filtrar. |

### Cálculo de stock semanal

El agente debe incluir una quinta herramienta para responder a la pregunta «¿tenemos suficiente stock para la semana?»:

#### Herramienta: `check_weekly_stock`

| Atributo | Valor |
|---|---|
| `name` | `check_weekly_stock` |
| `description` | Calcula si el stock actual de los productos es suficiente para cubrir una semana de consumo estimado. Usa el campo `Salidas (consumo)` del archivo `inventario_kfes.csv` como referencia de consumo semanal. |
| `parameters` | `store_id` (string, opcional): nombre de la tienda para filtrar. |

**Comportamiento:** este cálculo requiere datos históricos de consumo. El campo `Salidas (consumo)` del archivo semilla representa el consumo registrado. Si no se dispone de datos de consumo, el agente debe informar que no es posible realizar el cálculo.

### Comportamiento conversacional

1. **Identificación de producto y tienda:** el agente debe interpretar el nombre del producto y la tienda a partir del lenguaje natural.
   - El SKU se usa como identificador secundario para operaciones que requieran precisión.
   - Se permite búsqueda por coincidencia parcial (substring, case-insensitive) sobre el nombre del producto.
   - Si hay múltiples coincidencias, el agente debe preguntar a cuál se refiere.
   - Si el usuario no especifica la tienda y el producto existe en ambas ubicaciones, el agente debe preguntar antes de modificar el stock.
   - Para consultas de solo lectura, el agente puede mostrar las cantidades de ambas tiendas sin necesidad de aclaración.

2. **Consultas globales o por tienda:** las consultas pueden hacerse:
   - De forma global («¿qué productos tenemos?»).
   - Filtradas por tienda («¿qué productos tenemos en Plaza España?»).
   - El agente debe interpretar correctamente ambas modalidades.

3. **Manejo de errores:**
   - Si la API devuelve un error, el agente debe comunicarlo textualmente.
   - No debe inventar resultados ni afirmar que una operación se realizó si la API la rechazó.
   - Si un producto no existe, debe informar y preguntar si desea crearlo.

4. **Ambigüedad:**
   - Si falta información necesaria (tienda no especificada, cantidad no indicada, nombre ambiguo), el agente debe preguntar antes de actuar.
   - No debe asumir valores por defecto sin confirmación.

## 9. Bucle de ejecución

El agente implementa manualmente el siguiente ciclo (sin frameworks de agentes):

### Paso 1: Observar
- Recibir el mensaje del usuario desde la CLI.
- Añadir el mensaje al historial en memoria.
- Registrar en `conversation_log.csv` con `actor=user`.

### Paso 2: Pensar
- Enviar el historial completo + definiciones de herramientas al LLM (Groq).
- El LLM decide si responder directamente o solicitar una herramienta.

### Paso 3: Actuar (si el LLM solicita herramienta)
- Identificar el nombre de la herramienta seleccionada.
- Extraer los argumentos del LLM.
- Ejecutar la llamada HTTP a la API correspondiente.
- Registrar en `conversation_log.csv` con `actor=tool` y el nombre de la herramienta.

### Paso 4: Actualizar
- Incorporar el resultado de la API al historial del modelo.
- Registrar el resultado en `conversation_log.csv` con `actor=tool` y el resultado como mensaje.

### Paso 5: Repetir
- Volver al Paso 2 con el historial actualizado.
- Continuar hasta que el LLM responda sin solicitar herramientas.

### Paso 6: Responder
- Mostrar la respuesta final del LLM al usuario.
- Registrar en `conversation_log.csv` con `actor=agent`.

## 10. Historial y registro de conversaciones

### Historial en memoria
- El agente mantiene una lista en memoria con todos los mensajes intercambiados durante la sesión.
- Cada mensaje incluye: rol (`user`, `assistant`, `tool`), contenido y metadatos.

### Archivo persistente: `conversation_log.csv`

**Columnas obligatorias:**

| Campo | Descripción |
|---|---|
| `actor` | `user`, `agent` o `tool` |
| `message` | Contenido del mensaje o resultado del evento |
| `tool_call` | Nombre de la herramienta llamada; vacío si no aplica |
| `timestamp` | Fecha y hora en formato ISO 8601 |

**Comportamiento append-only:**
- No se borran registros anteriores al iniciar una nueva sesión.
- No se sobrescribe el fichero.
- Cada evento se añade como una nueva fila.
- Los registros se conservan entre sesiones indefinidamente.

**Reglas de registro:**

| Evento | `actor` | `message` | `tool_call` |
|---|---|---|---|
| Usuario escribe mensaje | `user` | Texto del mensaje | (vacío) |
| Agente llama a herramienta | `tool` | Argumentos enviados | Nombre de la herramienta |
| Resultado de herramienta | `tool` | Respuesta de la API | Nombre de la herramienta |
| Agente responde | `agent` | Respuesta final | (vacío) |

## 11. Interfaz CLI

### Inicio
```bash
python agent.py
```
El agente muestra un mensaje de bienvenida y queda a la espera de entrada.

### Entrada
- El usuario escribe preguntas o instrucciones en lenguaje natural.
- El prompt puede incluir un indicador visual (ej. `> ` o `Tú: `).

### Salida
- El agente muestra las respuestas del LLM formateadas de forma legible.
- Puede incluir nombre del asistente (ej. `KFES: ` o `Asistente: `).

### Continuidad
- La conversación se mantiene activa durante toda la sesión.
- El historial en memoria permite preguntas de seguimiento sin perder contexto.

### Salida
- El usuario puede escribir `salir`, `exit` o `quit` para terminar la sesión.
- También puede usarse Ctrl+C o Ctrl+D.

## 12. Configuración y ejecución

### Requisitos previos
- Python 3.10+
- `uv` instalado (gestor de dependencias)

### Instalación de dependencias

```bash
uv add fastapi uvicorn openai python-dotenv httpx
```

### Configuración de variables de entorno

Crear archivo `.env` en la raíz del proyecto:

```env
GROQ_API_KEY=gsk_tu_clave_aqui
GROQ_MODEL=llama-3.3-70b-versatile
```

El archivo `.env` debe incluirse en `.gitignore`.

### Ejecución

**Terminal 1 — API:**
```bash
uvicorn api.app:app --reload
```
La API arranca en `http://127.0.0.1:8000`.

**Terminal 2 — Agente:**
```bash
python agent.py
```

### Orden de arranque
1. Iniciar la API primero.
2. Iniciar el agente después.
3. El agente puede detenerse y reiniciarse sin reiniciar la API.

### Endpoints de prueba (opcional)
```bash
# Verificar que la API responde
curl http://127.0.0.1:8000/inventory
```

## 13. Criterios de aceptación

Cada criterio debe ser verificable mediante pruebas automatizadas o comprobación manual.

### API

| # | Criterio | Verificación |
|---|---|---|
| CA-01 | La API expone los cuatro endpoints obligatorios | `curl` a cada endpoint devuelve respuesta HTTP |
| CA-02 | GET `/inventory` devuelve listado completo con código 200 | Respuesta JSON con array de productos |
| CA-03 | GET `/inventory?store_id=...` filtra por tienda | Solo devuelve productos de esa tienda |
| CA-04 | POST `/inventory` crea un producto y devuelve 201 | El producto aparece en GET `/inventory` después de crearlo |
| CA-05 | POST `/inventory` rechaza datos inválidos con 400 | Enviar name vacío o quantity negativa devuelve error |
| CA-06 | POST `/inventory` rechaza duplicados con 409 | Crear mismo nombre + misma tienda dos veces |
| CA-07 | PATCH `/inventory/{id}` actualiza stock con delta positivo | La cantidad aumenta en GET después del PATCH |
| CA-08 | PATCH `/inventory/{id}` actualiza stock con delta negativo | La cantidad disminuye en GET después del PATCH |
| CA-09 | PATCH `/inventory/{id}` rechaza delta que lleve a stock negativo con 400 | Enviar delta mayor que stock actual |
| CA-10 | PATCH `/inventory/{id}` devuelve 404 si el ID no existe | Enviar ID inexistente |
| CA-11 | GET `/inventory/alerts` devuelve productos bajo su stock mínimo | Verificar que quantity <= stock_minimo |
| CA-12 | GET `/inventory/alerts?store_id=...` filtra por tienda | Solo devuelve alertas de esa tienda |
| CA-13 | Los cambios persisten tras reiniciar la API | Modificar stock, reiniciar servidor, verificar con GET |

### Agente

| # | Criterio | Verificación |
|---|---|---|
| CA-14 | El agente arranca y muestra mensaje de bienvenida | Ejecutar `python agent.py` |
| CA-15 | El agente responde a una pregunta de inventario | Preguntar "¿qué productos tenemos?" y obtener respuesta |
| CA-16 | El agente usa la herramienta get_inventory para consultar | Verificar en conversation_log.csv la llamada a la herramienta |
| CA-17 | El agente usa la herramienta update_stock para entradas | Decir "llegaron 10 unidades de X a Plaza España" |
| CA-18 | El agente usa la herramienta update_stock para salidas | Decir "vendimos 5 unidades de X en Plaza España" |
| CA-19 | El agente usa create_product para productos nuevos | Decir "registra un nuevo producto..." |
| CA-20 | El agente usa get_low_stock_alerts para stock bajo | Preguntar "¿qué productos están por agotarse?" |
| CA-21 | El agente usa check_weekly_stock para stock semanal | Preguntar "¿tenemos suficiente para la semana?" |
| CA-22 | El agente pregunta si falta información | Decir "vendimos café" (sin tienda) y debe preguntar |
| CA-23 | El agente informa si un producto no existe | Preguntar por un producto inexistente y debe comunicarlo |
| CA-24 | El agente informa si la API devuelve error | Intentar operación inválida y verificar que no inventa éxito |
| CA-25 | El agente mantiene contexto en una conversación | Hacer varias preguntas seguidas; la segunda puede referirse a la primera |
| CA-26 | El agente maneja consultas globales y por tienda | Consultar "todo" y luego "de Plaza España" |
| CA-27 | El agente termina con "salir" | Escribir "salir" y el programa finaliza |

### Registro de conversación

| # | Criterio | Verificación |
|---|---|---|
| CA-28 | `conversation_log.csv` existe después de interactuar | Comprobar que el archivo se crea |
| CA-29 | El archivo contiene las columnas correctas: actor, message, tool_call, timestamp | Leer cabecera del CSV |
| CA-30 | Aparecen registros con actor=user, agent y tool | Verificar en el archivo |
| CA-31 | Los registros no se sobrescriben al iniciar nueva sesión | Iniciar agente dos veces, el archivo debe tener más filas |
| CA-32 | El campo tool_call contiene el nombre de la herramienta cuando corresponde | Verificar registro de tool_call |

### Restricciones técnicas

| # | Criterio | Verificación |
|---|---|---|
| CA-33 | No se utilizan LangChain, LlamaIndex ni AutoGen | Revisar imports en agent.py |
| CA-34 | El agente no modifica el CSV directamente | Verificar que agent.py no importa csv ni escribe archivos de inventario |
| CA-35 | Las credenciales están en .env y no en el código | Revisar que no hay GROQ_API_KEY hardcodeada |
| CA-36 | `.env` está en `.gitignore` | Verificar contenido de .gitignore |

### Migración de datos

| # | Criterio | Verificación |
|---|---|---|
| CA-37 | Al arrancar la API sin products.csv, se crea a partir de inventario_kfes.csv | Verificar products.csv con datos migrados |
| CA-38 | Los valores decimales se normalizan (coma → punto) | Verificar formato numérico en products.csv |
| CA-39 | El campo SKU está presente en products.csv tras la migración | Verificar columna sku |

## 14. Decisiones adoptadas

Las siguientes decisiones de diseño se han adoptado tras la revisión del enunciado y la aprobación de Carla:

| # | Decisión | Resolución |
|---|---|---|
| D1 | SKU como identificador secundario | **Aprobado.** El SKU (CAF-001, BOL-002, etc.) se usa como identificador secundario junto al `product_id`. |
| D2 | Consultas globales o por tienda | **Aprobado.** Se permiten consultas globales (sin filtro) y filtradas por tienda. El agente interpreta ambas. |
| D3 | Umbral de alertas por producto | **Aprobado.** Cada producto tiene su propio `stock_minimo` como umbral. El endpoint `/inventory/alerts` lo usa directamente. |
| D4 | Migración de datos semilla | **Aprobado.** La API migra `inventario_kfes.csv` a `products.csv` automáticamente si este no existe. |
| D5 | Consulta de stock semanal | **Aprobado.** Se incluye herramienta `check_weekly_stock` que usa el campo `Salidas (consumo)` como referencia. |
| D6 | Coincidencia parcial por nombre | **Aprobado.** Búsqueda por substring case-insensitive. Si hay múltiples coincidencias, el agente pregunta. |
| D7 | Normalización de formato decimal | **Aprobado.** Se normaliza coma → punto decimal en la migración. |
| D8 | Poblado inicial de products.csv | **Aprobado.** Se puebla desde `inventario_kfes.csv` al arrancar la API por primera vez. |

---

## Historial de revisiones

| Fecha | Versión | Cambios |
|---|---|---|
| 2026-12-21 | 1.0 | Versión inicial del documento de especificaciones |
| 2026-12-21 | 1.1 | Incorporadas decisiones D1-D8 aprobadas por Carla |