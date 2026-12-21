from fastapi import FastAPI, HTTPException, Query, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from api.csv_helper import (
    actualizar_stock_en_csv,
    crear_producto_en_csv,
    escribir_inventario,
    leer_inventario,
    transferir_producto,
)
from api.schemas import ProductoCreate, ProductoTransfer, ProductoUpdate

app = FastAPI(title="KFES Inventory API")


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    message = exc.errors()[0].get("msg", "Datos inválidos")
    return JSONResponse(status_code=400, content={"detail": message})


@app.exception_handler(ValueError)
async def csv_error_handler(request, exc: ValueError):
    return JSONResponse(status_code=400, content={"detail": str(exc)})


@app.exception_handler(FileNotFoundError)
async def not_found_handler(request, exc: FileNotFoundError):
    return JSONResponse(status_code=500, content={"detail": str(exc)})


@app.exception_handler(Exception)
async def internal_error_handler(request, exc: Exception):
    return JSONResponse(status_code=500, content={"detail": "Error interno del servidor"})


@app.get("/inventory")
def get_inventory(tienda: str | None = Query(default=None)):
    """Lista todos los productos, opcionalmente filtrados por tienda."""
    products = leer_inventario()
    if tienda:
        products = [p for p in products if p["tienda"].casefold() == tienda.casefold()]
    return products


@app.get("/inventory/alerts")
def get_alerts(tienda: str | None = Query(default=None)):
    """Productos con estado PEDIR (stock_actual <= stock_minimo)."""
    products = leer_inventario()
    if tienda:
        products = [p for p in products if p["tienda"].casefold() == tienda.casefold()]
    return [p for p in products if p["estado"] == "PEDIR"]


@app.get("/inventory/search")
def search_products(q: str = Query(min_length=1)):
    """Busca productos por nombre, SKU o ID (parcial, case-insensitive)."""
    products = leer_inventario()
    q = q.strip().casefold()
    results = [
        p for p in products
        if q in p["producto"].casefold()
        or q in p["sku"].casefold()
        or q in p["id"].casefold()
    ]
    return results


@app.get("/inventory/{product_id}")
def get_product(product_id: str):
    """Obtiene un producto por su ID compuesto (ej: PE-CAF-001)."""
    products = leer_inventario()
    producto = next((p for p in products if p["id"].casefold() == product_id.casefold()), None)
    if producto is None:
        raise HTTPException(status_code=404, detail=f"Producto no encontrado: {product_id}")
    return producto


@app.post("/inventory", status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductoCreate):
    """Crea un producto nuevo en el inventario."""
    try:
        result = crear_producto_en_csv(payload.model_dump())
        return result
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc))


@app.patch("/inventory/{product_id}")
def update_stock(product_id: str, payload: ProductoUpdate):
    """Actualiza entradas, salidas o mermas de un producto.
    Recalcula automáticamente Stock actual, Valor total y Estado."""
    try:
        result = actualizar_stock_en_csv(product_id, payload.campo, payload.delta)
        return result
    except ValueError as exc:
        # Si es "no encontrado" -> 404, si es stock negativo -> 400
        if "no encontrado" in str(exc).lower():
            raise HTTPException(status_code=404, detail=str(exc))
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/inventory/{product_id}/transfer")
def transfer_stock(product_id: str, payload: ProductoTransfer):
    """Transfiere stock de un producto de una tienda a otra."""
    try:
        result = transferir_producto(product_id, payload.tienda_destino, payload.cantidad)
        return result
    except ValueError as exc:
        if "no encontrado" in str(exc).lower():
            raise HTTPException(status_code=404, detail=str(exc))
        raise HTTPException(status_code=400, detail=str(exc))
