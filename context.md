# CONTEXTO DEL PROYECTO — AGENTE DE INVENTARIO CON IA

## 1. Contexto empresarial
El proyecto consiste en desarrollar un sistema inteligente de gestión de inventario para **KFES**, una pequeña empresa familiar dedicada a la venta de suministros para cafeterías.

La empresa cuenta con dos establecimientos físicos —**Plaza España** y **Plaza Ramón y Cajal**— y su propietaria es Carla.

Actualmente, el inventario se gestiona mediante una hoja de cálculo compartida que los empleados no actualizan de forma consistente. Esto provoca falta de información fiable sobre las existencias, dificulta la planificación de compras y puede ocasionar pérdidas económicas.

Carla quiere solucionar este problema mediante un asistente de inteligencia artificial con el que pueda conversar en lenguaje natural.

No quiere depender de un panel de control que tenga que actualizar manualmente. Quiere poder preguntar por el inventario, comunicar ventas, registrar entregas y recibir avisos sobre productos con pocas existencias.

## 2. Objetivo del proyecto
Construir un agente de IA capaz de gestionar el inventario de las dos tiendas mediante una conversación en lenguaje natural.

El sistema debe permitir:

- Consultar el inventario completo.
- Consultar productos concretos.
- Registrar nuevos productos.
- Registrar entradas de mercancía.
- Registrar salidas por ventas.
- Consultar productos con stock bajo.
- Identificar en qué tienda se encuentra cada producto.
- Mantener el contexto de la conversación durante una sesión.
El objetivo es que Carla pueda comunicarse con el sistema como si estuviera hablando con un asistente que conoce el inventario y puede actuar sobre él.

## 3. Arquitectura general
El proyecto tiene dos componentes principales que deben funcionar conjuntamente.

### 3.1. API REST con FastAPI
La API será responsable de gestionar los datos del inventario.

Archivo principal:

`api/app.py`

La API debe proporcionar cuatro endpoints:

Método | Endpoint | Función

GET | `/inventory` | Obtener todos los productos.

POST | `/inventory` | Registrar un producto nuevo.

PATCH | `/inventory/{product_id}` | Actualizar las existencias mediante un incremento o decremento.

GET | `/inventory/alerts` | Consultar productos por debajo del umbral de stock.
La API debe leer y escribir los datos en un fichero CSV para mantener la persistencia entre sesiones y reinicios del servidor.

Debe devolver códigos HTTP apropiados y mensajes descriptivos cuando se produzcan errores.

### 3.2. Agente de inteligencia artificial
Archivo principal:

`agent.py`

El agente se conectará a **Groq** como proveedor LLM mediante el SDK compatible con OpenAI y utilizará la API como conjunto de herramientas (*tools*).

El modelo debe decidir qué herramienta utilizar según la petición de Carla.

Cada herramienta debe tener:

- `name`: nombre identificativo.
- `description`: descripción clara de su finalidad.
- `parameters`: parámetros definidos y tipados.
El agente debe implementar manualmente el bucle:

1. Observar: recibir el mensaje de Carla.
2. Pensar: enviar el mensaje y las herramientas disponibles al LLM.
3. Actuar: ejecutar la herramienta seleccionada mediante una llamada HTTP a la API.
4. Actualizar: incorporar el resultado de la herramienta al historial.
5. Repetir: volver a consultar al LLM hasta obtener una respuesta final.
El agente debe mantener el historial completo de mensajes en memoria durante cada sesión.

La interfaz será una CLI sencilla que permita escribir mensajes desde el terminal y recibir respuestas.

## 4. Catálogo de productos y organización de las tiendas

### Decisión de diseño
Se utilizará un único fichero `inventario_kfes.csv` para almacenar el inventario de las dos tiendas.

No se crearán dos ficheros independientes.

Cada registro representará un producto concreto dentro de una tienda determinada.

Para identificar la ubicación de las existencias se incorporará un campo `Tienda` con los valores `kfes - Plaza España` y `kfes - Plaza Ramón y Cajal`.

### Estructura del CSV real (`inventario_kfes.csv`)

Tienda | Código (SKU) | Producto | Unidad | Stock inicial | Entradas | Salidas (consumo) | Mermas | Stock actual | Stock mínimo | Stock máximo | Caducidad próxima | Coste unitario (€) | Valor total (€) | Estado | Fecha de última actualización

**Dos sucursales:**

- **kfes - Plaza España** — 14 productos
- **kfes - Plaza Ramón y Cajal** — 14 productos

**Categorías de productos (14 SKU distintos):**

- **Cafés:** Café en grano natural 1 kg (CAF-001), Café descafeinado molido 500 g (CAF-002)
- **Lácteos:** Leche entera brik 1 L (LEC-001), Bebida de avena barista 1 L (LEC-002)
- **Bollería:** Croissant de mantequilla (BOL-001), Napolitana de chocolate (BOL-002), Cookie de chocolate blanco (BOL-003), Cookie de chocolate negro (BOL-004)
- **Bebidas:** Agua mineral botella 500 ml (BEB-001), Refresco de cola lata 330 ml (BEB-002), Refresco de naranja lata 330 ml (BEB-003)
- **Desechables:** Vaso cartón 8 oz (DES-001), Tapa vaso 8 oz (DES-002), Azúcar blanco en sobres (DES-003)

**Unidades de medida:** `kg`, `ud` (unidades), `L` (litros), `paq` (paquetes)

**Estados posibles:** `OK`, `PEDIR`, `EXCESO`

### Reglas del inventario

- Cada registro tendrá un identificador único (compuesto por tienda + SKU).
- Un mismo producto (mismo SKU) podrá aparecer en las dos tiendas como registros independientes.
- Las cantidades de cada tienda se gestionarán de manera independiente.
- El inventario global podrá obtenerse consultando los registros de ambas tiendas.
- El campo `Unidad` permitirá trabajar con unidades, kilogramos, litros, paquetes u otras medidas.
- No se deben sumar cantidades de unidades de medida diferentes como si fueran equivalentes.
El campo `Tienda` identifica los dos establecimientos: `kfes - Plaza España` y `kfes - Plaza Ramón y Cajal`.

No se deben añadir funcionalidades de transferencia entre tiendas salvo que se aprueben expresamente.

## 5. Comportamiento esperado del agente
El agente debe comprender las intenciones de Carla y traducirlas en operaciones sobre la API.

Ejemplos de interacciones:

### Registrar una entrada de mercancía
Carla:

"Acaban de llegar 30 unidades de leche de avena a la tienda 1".

Comportamiento esperado:

1. Identificar el producto.
2. Identificar la tienda.
3. Determinar que se trata de una entrada de stock.
4. Localizar el producto correspondiente.
5. Utilizar la herramienta de actualización con `delta` positivo.
6. Informar del resultado.

### Registrar una venta
Carla:

"Vendimos 12 bolsas de café arábica hoy en la tienda 2".

Comportamiento esperado:

1. Identificar el producto.
2. Identificar la tienda.
3. Interpretar que se trata de una salida de stock.
4. Utilizar `delta` negativo.
5. Confirmar la actualización.

### Consultar productos con stock bajo
Carla:

"¿Qué productos están por agotarse?".

Comportamiento esperado:

1. Utilizar el endpoint de alertas.
2. Recuperar los productos que cumplen el umbral.
3. Presentar los resultados de forma clara y comprensible.

### Consultar inventario
Carla:

"¿Cuánto café arábica tenemos?".

Comportamiento esperado:

1. Consultar el inventario.
2. Identificar los registros correspondientes.
3. Mostrar las cantidades y unidades.
4. Diferenciar las existencias de cada tienda cuando proceda.

### Preguntas que necesitan aclaración
Si Carla no especifica la tienda y existen varias ubicaciones posibles para el producto, el agente debe solicitar aclaración antes de modificar el stock.

Nunca debe inventar cantidades, productos, tiendas ni resultados de operaciones.

Si un producto no existe, debe comunicarlo y solicitar la información necesaria antes de registrar una entrada o salida.

Si una operación falla en la API, debe informar del error y no afirmar que el inventario se ha actualizado.

## 6. Bucle de herramientas y gestión del historial
El agente debe utilizar las herramientas de la API mediante el mecanismo de tool calling del LLM.

No debe ejecutar directamente operaciones de inventario modificando el CSV desde `agent.py`.

La API será la única responsable de leer y modificar el inventario.

Cuando el LLM solicite una herramienta:

1. El agente identifica el nombre de la herramienta.
2. Extrae los argumentos.
3. Ejecuta la llamada HTTP correspondiente.
4. Recibe el resultado de la API.
5. Incorpora la llamada y su resultado al historial.
6. Vuelve a consultar al LLM.
7. Continúa hasta que el modelo genere una respuesta final.
El bucle debe admitir varias llamadas a herramientas dentro de una misma interacción.

## 7. Registro de conversación
Se utilizará un fichero:

`conversation_log.csv`

Debe registrar cada evento del bucle con los siguientes campos:

Campo | Descripción

`actor` | `user`, `agent` o `tool`.

`message` | Contenido del mensaje o resultado del evento.

`tool_call` | Nombre de la herramienta llamada; vacío si no aplica.

`timestamp` | Fecha y hora en formato ISO 8601.
El archivo debe ser append-only:

- No se deben borrar registros anteriores.
- No se debe sobrescribir el fichero al iniciar una nueva sesión.
- Cada nuevo evento debe añadirse como una fila.
- Debe conservarse el historial entre sesiones.
La estructura correcta utiliza `actor`, no `action`.

## 8. Tecnologías y dependencias
Tecnologías previstas:

- Python.
- FastAPI.
- Uvicorn.
- OpenAI SDK compatible con el proveedor LLM.
- python-dotenv.
- CSV para persistencia.
- HTTP para la comunicación entre agente y API.

### Proveedor LLM
El proyecto utiliza **Groq** como proveedor del modelo de lenguaje. Groq ofrece inferencia de alta velocidad para modelos open-source y es compatible con el formato de tool calling del SDK de OpenAI.

Se contemplan estas variables de entorno:

Variable | Descripción
--- | ---
`GROQ_API_KEY` | Clave de API para autenticarse en Groq.
`GROQ_MODEL` | Nombre del modelo a utilizar (por ejemplo: `llama-3.3-70b-versatile`).

Las claves se proporcionarán al desplegar el proyecto y deben guardarse en un archivo `.env`.

El fichero `.env` debe estar incluido en `.gitignore` y nunca debe subirse al repositorio.

## 9. Restricciones técnicas obligatorias

- No utilizar LangChain.
- No utilizar LlamaIndex.
- No utilizar AutoGen.
- No utilizar otros frameworks de agentes.
- Implementar manualmente el bucle del agente en Python.
- Mantener la API separada del agente.
- No modificar el CSV directamente desde el agente.
- No almacenar credenciales en el código.
- No sobrescribir el registro de conversación.
- No inventar resultados de herramientas.
- No afirmar que una operación se ha realizado si la API ha devuelto un error.

## 10. Arranque del sistema
El proyecto necesita dos procesos independientes.

Terminal 1 — API:

`uvicorn api.app:app --reload`

Terminal 2 — Agente:

`python agent.py`

La API debe estar funcionando antes de iniciar el agente.

El agente podrá detenerse y reiniciarse sin necesidad de reiniciar la API.

## 11. Criterios de calidad y evaluación
El desarrollo debe cumplir los siguientes objetivos:

- Los cuatro endpoints funcionan correctamente.
- Los datos persistirán en `inventario_kfes.csv`.
- El inventario sobrevive a reinicios del servidor.
- Las tools están correctamente definidas.
- El agente selecciona las herramientas adecuadas.
- El bucle completo funciona.
- Los resultados de las tools se incorporan al historial.
- Se permiten interacciones con varios pasos.
- El historial se mantiene en memoria durante la sesión.
- `conversation_log.csv` registra los eventos correctamente.
- Los registros se conservan entre sesiones.
- No se utilizan frameworks de agentes.

## 12. Aspectos que requieren atención antes de implementar
El enunciado plantea algunas capacidades que necesitan una definición adicional:

- Consultar si hay suficiente stock para cubrir una semana requiere conocer el consumo previsto. No existe todavía una fuente de datos de ventas históricas ni una fórmula definida para calcularlo.
- El umbral predeterminado de alertas es 10, pero hay que tener en cuenta que el catálogo utiliza distintas unidades de medida.
- La identificación de productos debe evitar confusiones entre nombres similares.
- Las operaciones que modifiquen existencias deben identificar correctamente el producto y la tienda.
- Si falta información necesaria para realizar una modificación, el agente debe preguntar antes de actuar.
No se deben inventar reglas de negocio para resolver estas cuestiones sin documentar primero la decisión.

## 13. Instrucción general para el agente de programación
Este documento proporciona el contexto empresarial, funcional y técnico del proyecto.

Antes de implementar:

1. Analiza la estructura existente del repositorio.
2. Lee el README y las instrucciones de la plantilla.
3. Identifica los archivos existentes y las dependencias.
4. Contrasta el estado del proyecto con los requisitos de este documento.
5. Identifica decisiones pendientes, riesgos y posibles contradicciones.
No supongas que los archivos o estructuras ya existen si no lo has comprobado.

Respeta el alcance académico del ejercicio y evita introducir complejidad innecesaria.

El objetivo es construir un agente de inventario funcional, fiable y comprensible, que Carla pueda utilizar mediante lenguaje natural.
