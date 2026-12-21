import csv
import json
import os
import sys
from pathlib import Path

import httpx
from dotenv import load_dotenv
from openai import OpenAI

from conversation_logger import log_event

PROJECT_DIR = Path(__file__).resolve().parent
load_dotenv(PROJECT_DIR / ".env")

API_URL = os.getenv("FASTAPI_URL", "http://127.0.0.1:8000")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_inventory",
            "description": "Obtiene el inventario completo o filtrado por tienda. Cada producto incluye id (PE-CAF-001), tienda, sku, producto, unidad, stock_actual, stock_minimo, stock_maximo, coste, valor_total, estado (OK/PEDIR/EXCESO).",
            "parameters": {
                "type": "object",
                "properties": {"tienda": {"type": "string", "description": "Nombre de la tienda (opcional)"}},
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_product",
            "description": "Registra un producto nuevo. Requiere tienda, sku, producto (nombre), unidad (ud/kg/L/paq), stock_actual, stock_minimo, stock_maximo, coste_unitario.",
            "parameters": {
                "type": "object",
                "properties": {
                    "tienda": {"type": "string", "description": "'kfes - Plaza España' o 'kfes - Plaza Ramón y Cajal'"},
                    "sku": {"type": "string", "description": "Código SKU del producto"},
                    "producto": {"type": "string", "description": "Nombre del producto"},
                    "unidad": {"type": "string", "description": "ud, kg, L o paq"},
                    "stock_actual": {"type": "number", "description": "Cantidad inicial"},
                    "stock_minimo": {"type": "number", "description": "Stock mínimo para alertas"},
                    "stock_maximo": {"type": "number", "description": "Stock máximo"},
                    "coste_unitario": {"type": "number", "description": "Coste por unidad en euros"},
                },
                "required": ["tienda", "sku", "producto", "unidad", "stock_actual"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "update_stock",
            "description": "Registra entradas, salidas (consumo) o mermas de un producto. Usa el ID compuesto (ej: PE-CAF-001). El sistema recalcula automáticamente el stock actual, valor total y estado.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_id": {"type": "string", "description": "ID del producto (ej: PE-CAF-001 o PRC-CAF-001)"},
                    "campo": {"type": "string", "description": "'entradas' para mercancía recibida, 'salidas' para ventas/consumo, 'mermas' para pérdidas"},
                    "delta": {"type": "number", "description": "Cantidad (siempre positiva)"},
                },
                "required": ["product_id", "campo", "delta"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "transfer_stock",
            "description": "Transfiere stock de un producto de una tienda a otra.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_id": {"type": "string", "description": "ID del producto en tienda origen (ej: PE-CAF-001)"},
                    "tienda_destino": {"type": "string", "description": "'kfes - Plaza España' o 'kfes - Plaza Ramón y Cajal'"},
                    "cantidad": {"type": "number", "description": "Cantidad a transferir"},
                },
                "required": ["product_id", "tienda_destino", "cantidad"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_low_stock_alerts",
            "description": "Consulta productos con estado PEDIR (stock_actual <= stock_minimo).",
            "parameters": {
                "type": "object",
                "properties": {"tienda": {"type": "string", "description": "Nombre de la tienda (opcional)"}},
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_product_by_id",
            "description": "Obtiene un producto específico por su ID compuesto (ej: PE-CAF-001, PRC-BOL-003). Devuelve todos sus datos: nombre, tienda, stock, estado, etc.",
            "parameters": {
                "type": "object",
                "properties": {"product_id": {"type": "string", "description": "ID del producto (ej: PE-CAF-001 o PRC-BOL-003)"}},
                "required": ["product_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_products",
            "description": "Busca productos por nombre, SKU o ID. Ideal para preguntar 'dame los códigos de las cookies', 'productos de leche', 'cafés', etc. Devuelve ID, nombre, tienda y stock de cada coincidencia.",
            "parameters": {
                "type": "object",
                "properties": {"q": {"type": "string", "description": "Término de búsqueda: nombre, SKU o ID parcial (ej: cookie, leche, BOL, café)"}},
                "required": ["q"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "check_weekly_stock",
            "description": "Calcula si el stock actual de cada producto cubre su consumo semanal (salidas registradas). Lee directamente del archivo de inventario.",
            "parameters": {
                "type": "object",
                "properties": {"tienda": {"type": "string", "description": "Nombre de la tienda (opcional)"}},
                "required": [],
            },
        },
    },
]

SYSTEM_PROMPT = """Eres el asistente de inventario de KFES, una empresa de suministros para cafeterías con dos tiendas: 'kfes - Plaza España' y 'kfes - Plaza Ramón y Cajal'.

REGLAS IMPORTANTES:
1. Los IDs de producto son compuestos: PE-CAF-001 (Plaza España) o PRC-CAF-001 (Plaza Ramón y Cajal).
2. Para modificar stock usa 'entradas' (llegó mercancía), 'salidas' (se vendió/consumió) o 'mermas' (se estropeó/perdió).
3. El delta SIEMPRE es positivo. El sistema sabe si suma o resta según el campo.
4. Si no sabes de qué tienda habla el usuario, PREGUNTA antes de actuar.
5. Para consultas de solo lectura puedes mostrar ambas tiendas libremente.
6. Usa coincidencias parciales de nombre (case-insensitive) para buscar productos.
7. Si una operación falla, comunica el error exacto sin inventar éxito.
8. No inventes datos ni cantidades.
9. Los estados posibles: OK (stock normal), PEDIR (stock bajo), EXCESO (demasiado stock)."""


def _request(method: str, path: str, **kwargs):
    try:
        response = httpx.request(method, f"{API_URL}{path}", timeout=10, **kwargs)
        if response.status_code >= 400:
            try:
                detail = response.json().get("detail", response.text)
            except json.JSONDecodeError:
                detail = response.text
            return json.dumps({"error": True, "status": response.status_code, "detail": detail}, ensure_ascii=False)
        return json.dumps(response.json(), ensure_ascii=False)
    except httpx.RequestError as exc:
        return json.dumps({"error": True, "detail": f"No se pudo conectar con la API: {exc}"}, ensure_ascii=False)


def ejecutar_get_inventory(tienda=None):
    params = {"tienda": tienda} if tienda else None
    return _request("GET", "/inventory", params=params)


def ejecutar_create_product(tienda, sku, producto, unidad, stock_actual, stock_minimo=0, stock_maximo=0, coste_unitario=0):
    payload = {
        "tienda": tienda, "sku": sku, "producto": producto,
        "unidad": unidad, "stock_actual": stock_actual,
        "stock_minimo": stock_minimo, "stock_maximo": stock_maximo,
        "coste_unitario": coste_unitario,
    }
    return _request("POST", "/inventory", json=payload)


def ejecutar_update_stock(product_id, campo, delta):
    return _request("PATCH", f"/inventory/{product_id}", json={"campo": campo, "delta": delta})


def ejecutar_transfer_stock(product_id, tienda_destino, cantidad):
    return _request("POST", f"/inventory/{product_id}/transfer", json={"tienda_destino": tienda_destino, "cantidad": cantidad})


def ejecutar_get_low_stock_alerts(tienda=None):
    params = {"tienda": tienda} if tienda else None
    return _request("GET", "/inventory/alerts", params=params)


def ejecutar_get_product_by_id(product_id):
    return _request("GET", f"/inventory/{product_id}")


def ejecutar_check_weekly_stock(tienda=None):
    inventory_text = ejecutar_get_inventory(tienda)
    inventory = json.loads(inventory_text)
    if isinstance(inventory, dict) and inventory.get("error"):
        return inventory_text

    results = []
    for product in inventory:
        consumption = product.get("salidas", 0)
        results.append({
            "id": product["id"],
            "producto": product["producto"],
            "tienda": product["tienda"],
            "stock_actual": product["stock_actual"],
            "consumo_semanal": consumption,
            "suficiente": product["stock_actual"] >= consumption,
        })

    if not results:
        return json.dumps({"error": True, "detail": "No hay datos disponibles"}, ensure_ascii=False)
    return json.dumps(results, ensure_ascii=False)


def ejecutar_search_products(q):
    return _request("GET", "/inventory/search", params={"q": q})


def _truncate_tool_result(result: str, max_chars: int = 1200) -> str:
    """Trunca resultados largos para no exceder límite de 7000 ITPM de Groq."""
    if len(result) > max_chars:
        return result[:max_chars] + "\n...[truncado]"
    return result


TOOL_FUNCTIONS = {
    "get_inventory": ejecutar_get_inventory,
    "create_product": ejecutar_create_product,
    "update_stock": ejecutar_update_stock,
    "transfer_stock": ejecutar_transfer_stock,
    "get_low_stock_alerts": ejecutar_get_low_stock_alerts,
    "get_product_by_id": ejecutar_get_product_by_id,
    "search_products": ejecutar_search_products,
    "check_weekly_stock": ejecutar_check_weekly_stock,
}


def main():
    if not GROQ_API_KEY:
        print("Error: GROQ_API_KEY no está definida. Configura el archivo .env.")
        return 1

    client = OpenAI(api_key=GROQ_API_KEY, base_url="https://api.groq.com/openai/v1")
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]

    print("KFES - Asistente de inventario")
    print("Escribe 'salir', 'exit' o 'quit' para terminar.")

    while True:
        try:
            user_message = input("Tú: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nHasta pronto.")
            break

        if not user_message:
            continue
        if user_message.casefold() in {"salir", "exit", "quit"}:
            print("KFES: Hasta pronto.")
            break

        log_event("user", user_message, "")
        messages.append({"role": "user", "content": user_message})

        while True:
            try:
                completion = client.chat.completions.create(
                    model=GROQ_MODEL,
                    messages=messages,
                    tools=TOOLS,
                    tool_choice="auto",
                    max_tokens=800,
                )
            except Exception as exc:
                print(f"KFES: Error al consultar Groq: {exc}")
                break

            assistant_message = completion.choices[0].message
            tool_calls = getattr(assistant_message, "tool_calls", None)

            if not tool_calls:
                response = assistant_message.content or ""
                messages.append({"role": "assistant", "content": response})
                log_event("agent", response, "")
                print(f"KFES: {response}")
                # Podar historial: mantener solo system + último par mensajes
                if len(messages) > 5:
                    messages = [messages[0]] + messages[-4:]
                break

            # Podar antes de añadir tool_calls si el historial crece mucho
            if len(messages) > 8:
                messages = [messages[0]] + messages[-6:]

            messages.append({
                "role": "assistant",
                "content": assistant_message.content,
                "tool_calls": [
                    {
                        "id": call.id,
                        "type": "function",
                        "function": {"name": call.function.name, "arguments": call.function.arguments},
                    }
                    for call in tool_calls
                ],
            })

            for call in tool_calls:
                tool_name = call.function.name
                try:
                    arguments = json.loads(call.function.arguments or "{}")
                except json.JSONDecodeError:
                    arguments = {}

                log_event("tool", json.dumps(arguments, ensure_ascii=False), tool_name)
                function = TOOL_FUNCTIONS.get(tool_name)
                if function is None:
                    result = json.dumps({"error": True, "detail": f"Herramienta desconocida: {tool_name}"}, ensure_ascii=False)
                else:
                    try:
                        result = function(**arguments)
                    except Exception as exc:
                        result = json.dumps({"error": True, "detail": str(exc)}, ensure_ascii=False)

                result = _truncate_tool_result(result)  # Truncar resultado si es necesario

                log_event("tool", result, tool_name)
                messages.append({"role": "tool", "tool_call_id": call.id, "content": _truncate_tool_result(result)})

    return 0


if __name__ == "__main__":
    sys.exit(main())
