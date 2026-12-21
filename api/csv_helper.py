import csv
import os
from datetime import date
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent.parent
CSV_FILENAME = "products.csv"
PRODUCTS_PATH = PROJECT_DIR / CSV_FILENAME

# Columnas del CSV
COLUMNS = [
    "Tienda", "Código (SKU)", "Producto", "Unidad",
    "Stock inicial", "Entradas", "Salidas (consumo)", "Mermas",
    "Stock actual", "Stock mínimo", "Stock máximo",
    "Caducidad próxima", "Coste unitario (€)", "Valor total (€)",
    "Estado", "Fecha de última actualización",
]
DELIMITER = ";"


def _parse_number(value: str) -> float:
    """Convierte un valor numérico (con coma decimal o punto) a float."""
    try:
        normalized = str(value).strip().replace(" ", "")
        if "," in normalized and "." in normalized:
            normalized = normalized.replace(".", "").replace(",", ".")
        elif "," in normalized:
            normalized = normalized.replace(",", ".")
        return float(normalized)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Valor numérico inválido: {value}") from exc


def _format_number(value: float) -> str:
    """Formatea número con coma decimal para el CSV."""
    return str(value).replace(".", ",")


def _today_str() -> str:
    return date.today().strftime("%d/%m/%Y")


def _calcular_estado(stock_actual: float, stock_minimo: float, stock_maximo: float) -> str:
    if stock_actual <= stock_minimo:
        return "PEDIR"
    elif stock_actual > stock_maximo:
        return "EXCESO"
    return "OK"


def _generar_id(tienda: str, sku: str) -> str:
    """Genera ID compuesto: PE-CAF-001 o PRC-CAF-001."""
    prefix = "PE" if "españa" in tienda.lower() else "PRC"
    return f"{prefix}-{sku}"


def _inventario_a_dicts(rows: list[dict]) -> list[dict]:
    """Convierte filas del CSV a diccionarios con tipos Python."""
    result = []
    for row in rows:
        stock_actual = _parse_number(row.get("Stock actual", "0"))
        stock_minimo = _parse_number(row.get("Stock mínimo", "0"))
        stock_maximo = _parse_number(row.get("Stock máximo", "0"))
        coste = _parse_number(row.get("Coste unitario (€)", "0"))
        valor_total = _parse_number(row.get("Valor total (€)", "0"))
        result.append({
            "id": _generar_id(row["Tienda"], row["Código (SKU)"]),
            "tienda": row["Tienda"].strip(),
            "sku": row["Código (SKU)"].strip(),
            "producto": row["Producto"].strip(),
            "unidad": row["Unidad"].strip(),
            "stock_inicial": _parse_number(row.get("Stock inicial", "0")),
            "entradas": _parse_number(row.get("Entradas", "0")),
            "salidas": _parse_number(row.get("Salidas (consumo)", "0")),
            "mermas": _parse_number(row.get("Mermas", "0")),
            "stock_actual": stock_actual,
            "stock_minimo": stock_minimo,
            "stock_maximo": stock_maximo,
            "caducidad": row.get("Caducidad próxima", "").strip(),
            "coste_unitario": coste,
            "valor_total": valor_total,
            "estado": _calcular_estado(stock_actual, stock_minimo, stock_maximo),
            "fecha_actualizacion": row.get("Fecha de última actualización", "").strip() or _today_str(),
        })
    return result


def _dicts_a_inventario(products: list[dict]) -> list[dict]:
    """Convierte diccionarios Python de vuelta a filas del CSV."""
    rows = []
    for p in products:
        sa = p["stock_actual"]
        smin = p["stock_minimo"]
        smax = p["stock_maximo"]
        estado = _calcular_estado(sa, smin, smax)
        valor_total = sa * p["coste_unitario"]
        rows.append({
            "Tienda": p["tienda"],
            "Código (SKU)": p["sku"],
            "Producto": p["producto"],
            "Unidad": p["unidad"],
            "Stock inicial": _format_number(p["stock_inicial"]),
            "Entradas": _format_number(p["entradas"]),
            "Salidas (consumo)": _format_number(p["salidas"]),
            "Mermas": _format_number(p["mermas"]),
            "Stock actual": _format_number(sa),
            "Stock mínimo": _format_number(smin),
            "Stock máximo": _format_number(smax),
            "Caducidad próxima": p["caducidad"],
            "Coste unitario (€)": _format_number(p["coste_unitario"]),
            "Valor total (€)": _format_number(valor_total),
            "Estado": estado,
            "Fecha de última actualización": _today_str(),
        })
    return rows


def leer_inventario() -> list[dict]:
    """Lee products.csv y devuelve lista de diccionarios con tipos Python."""
    if not PRODUCTS_PATH.exists():
        raise FileNotFoundError(f"No se encuentra el archivo {CSV_FILENAME}")
    try:
        with PRODUCTS_PATH.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f, delimiter=DELIMITER)
            if reader.fieldnames is None:
                raise ValueError("El archivo CSV está vacío o corrupto")
            # Verificar columnas esenciales
            required = {"Tienda", "Código (SKU)", "Producto", "Stock actual"}
            if not required.issubset(set(reader.fieldnames)):
                raise ValueError(f"Formato inesperado: columnas esperadas no encontradas")
            rows = list(reader)
        return _inventario_a_dicts(rows)
    except (csv.Error, OSError) as exc:
        raise ValueError(f"Error al leer {CSV_FILENAME}: {exc}") from exc


def escribir_inventario(products: list[dict]) -> None:
    """Escribe la lista de productos de vuelta a products.csv."""
    PRODUCTS_PATH.parent.mkdir(parents=True, exist_ok=True)
    temp_path = PRODUCTS_PATH.with_suffix(".csv.tmp")
    try:
        rows = _dicts_a_inventario(products)
        with temp_path.open("w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=COLUMNS, delimiter=DELIMITER)
            writer.writeheader()
            writer.writerows(rows)
        os.replace(temp_path, PRODUCTS_PATH)
    except (csv.Error, OSError) as exc:
        if temp_path.exists():
            temp_path.unlink()
        raise ValueError(f"Error al escribir {CSV_FILENAME}: {exc}") from exc


def crear_producto_en_csv(producto: dict) -> dict:
    """
    Añade un producto nuevo al inventario.
    'producto' debe tener: tienda, sku, producto, unidad, stock_actual,
    stock_minimo, stock_maximo, coste_unitario, caducidad (opcional).
    Retorna el producto con todos los campos calculados.
    """
    products = leer_inventario()
    # Verificar duplicado (mismo SKU + misma tienda)
    for p in products:
        if p["sku"].casefold() == producto["sku"].casefold() and p["tienda"].casefold() == producto["tienda"].casefold():
            raise ValueError(f"Ya existe el producto {producto['sku']} en {producto['tienda']}")

    sa = float(producto.get("stock_actual", 0))
    smin = float(producto.get("stock_minimo", 0))
    smax = float(producto.get("stock_maximo", 0))
    coste = float(producto.get("coste_unitario", 0))

    nuevo = {
        "id": _generar_id(producto["tienda"], producto["sku"]),
        "tienda": producto["tienda"],
        "sku": producto["sku"],
        "producto": producto["producto"],
        "unidad": producto["unidad"],
        "stock_inicial": sa,
        "entradas": 0,
        "salidas": 0,
        "mermas": 0,
        "stock_actual": sa,
        "stock_minimo": smin,
        "stock_maximo": smax,
        "caducidad": producto.get("caducidad", ""),
        "coste_unitario": coste,
        "valor_total": sa * coste,
        "estado": _calcular_estado(sa, smin, smax),
        "fecha_actualizacion": _today_str(),
    }
    products.append(nuevo)
    escribir_inventario(products)
    return nuevo


def actualizar_stock_en_csv(product_id: str, campo: str, delta: float) -> dict:
    """
    Actualiza un campo numérico de un producto identificado por su ID compuesto (PE-CAF-001).
    'campo' puede ser: "entradas", "salidas", "mermas".
    Además recalcula: Stock actual, Valor total, Estado, Fecha.
    """
    products = leer_inventario()
    producto = next((p for p in products if p["id"].casefold() == product_id.casefold()), None)
    if producto is None:
        raise ValueError(f"Producto no encontrado: {product_id}")

    if campo not in ("entradas", "salidas", "mermas"):
        raise ValueError(f"Campo inválido: {campo}. Use 'entradas', 'salidas' o 'mermas'.")

    delta_f = float(delta)
    if campo == "entradas":
        producto["entradas"] += delta_f
    elif campo == "salidas":
        producto["salidas"] += delta_f
    elif campo == "mermas":
        producto["mermas"] += delta_f

    # Recalcular stock actual = stock_inicial + entradas - salidas - mermas
    producto["stock_actual"] = producto["stock_inicial"] + producto["entradas"] - producto["salidas"] - producto["mermas"]

    if producto["stock_actual"] < 0:
        # Revertir si quedara negativo
        if campo == "entradas":
            producto["entradas"] -= delta_f
        elif campo == "salidas":
            producto["salidas"] -= delta_f
        elif campo == "mermas":
            producto["mermas"] -= delta_f
        producto["stock_actual"] = producto["stock_inicial"] + producto["entradas"] - producto["salidas"] - producto["mermas"]
        raise ValueError("La operación dejaría el stock en negativo")

    # Recalcular valor total y estado
    producto["valor_total"] = producto["stock_actual"] * producto["coste_unitario"]
    producto["estado"] = _calcular_estado(producto["stock_actual"], producto["stock_minimo"], producto["stock_maximo"])
    producto["fecha_actualizacion"] = _today_str()

    escribir_inventario(products)
    return producto


def transferir_producto(product_id: str, tienda_destino: str, cantidad: float) -> dict:
    """
    Transfiere 'cantidad' unidades de un producto de una tienda a otra.
    Busca el producto en la tienda origen (por SKU dentro del ID), descuenta,
    y lo añade/actualiza en la tienda destino.
    Retorna el producto actualizado en la tienda destino.
    """
    products = leer_inventario()
    origen = next((p for p in products if p["id"].casefold() == product_id.casefold()), None)
    if origen is None:
        raise ValueError(f"Producto no encontrado: {product_id}")

    # Validar que el destino sea diferente del origen
    if origen["tienda"].strip().casefold() == tienda_destino.strip().casefold():
        raise ValueError(f"El destino debe ser una tienda diferente a '{origen['tienda']}'")

    sku = origen["sku"]
    cantidad_f = float(cantidad)
    if cantidad_f <= 0:
        raise ValueError("La cantidad a transferir debe ser positiva")
    if origen["stock_actual"] < cantidad_f:
        raise ValueError(f"Stock insuficiente en origen: {origen['stock_actual']} < {cantidad_f}")

    # Descontar del origen
    origen["salidas"] += cantidad_f
    origen["stock_actual"] = origen["stock_inicial"] + origen["entradas"] - origen["salidas"] - origen["mermas"]
    origen["estado"] = _calcular_estado(origen["stock_actual"], origen["stock_minimo"], origen["stock_maximo"])
    origen["fecha_actualizacion"] = _today_str()

    # Buscar o crear en destino
    destino_id = _generar_id(tienda_destino, sku)
    destino = next((p for p in products if p["id"].casefold() == destino_id.casefold()), None)
    if destino is None:
        # Crear nuevo registro en destino con los mismos datos base
        destino = {
            "id": destino_id,
            "tienda": tienda_destino,
            "sku": sku,
            "producto": origen["producto"],
            "unidad": origen["unidad"],
            "stock_inicial": cantidad_f,
            "entradas": 0,
            "salidas": 0,
            "mermas": 0,
            "stock_actual": cantidad_f,
            "stock_minimo": origen["stock_minimo"],
            "stock_maximo": origen["stock_maximo"],
            "caducidad": origen["caducidad"],
            "coste_unitario": origen["coste_unitario"],
            "valor_total": cantidad_f * origen["coste_unitario"],
            "estado": _calcular_estado(cantidad_f, origen["stock_minimo"], origen["stock_maximo"]),
            "fecha_actualizacion": _today_str(),
        }
        products.append(destino)
    else:
        destino["entradas"] += cantidad_f
        destino["stock_actual"] = destino["stock_inicial"] + destino["entradas"] - destino["salidas"] - destino["mermas"]
        destino["estado"] = _calcular_estado(destino["stock_actual"], destino["stock_minimo"], destino["stock_maximo"])
        destino["fecha_actualizacion"] = _today_str()

    escribir_inventario(products)
    return destino
