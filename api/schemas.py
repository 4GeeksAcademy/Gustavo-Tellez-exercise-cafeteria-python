from datetime import date

from pydantic import BaseModel, Field, field_validator


UNIDADES_VALIDAS = {"ud", "kg", "L", "paq"}
TIENDAS_VALIDAS = {"kfes - plaza españa", "kfes - plaza ramón y cajal"}
CAMPOS_STOCK = {"entradas", "salidas", "mermas"}


class ProductoCreate(BaseModel):
    tienda: str
    sku: str
    producto: str
    unidad: str
    stock_actual: float = 0
    stock_minimo: float = 0
    stock_maximo: float = 0
    coste_unitario: float = 0
    caducidad: str = ""

    @field_validator("producto")
    @classmethod
    def producto_not_empty(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("El nombre del producto no puede estar vacío")
        return value.strip()

    @field_validator("tienda")
    @classmethod
    def tienda_valida(cls, value: str) -> str:
        v = value.strip().lower()
        if v not in TIENDAS_VALIDAS:
            raise ValueError(f"Tienda inválida. Use: 'kfes - Plaza España' o 'kfes - Plaza Ramón y Cajal'")
        return value.strip()

    @field_validator("unidad")
    @classmethod
    def unidad_valida(cls, value: str) -> str:
        v = value.strip().lower()
        if v not in UNIDADES_VALIDAS:
            raise ValueError(f"Unidad inválida. Use una de: {', '.join(sorted(UNIDADES_VALIDAS))}")
        return value.strip()

    @field_validator("stock_actual", "stock_minimo", "stock_maximo", "coste_unitario")
    @classmethod
    def no_negativo(cls, value: float) -> float:
        if value < 0:
            raise ValueError("Los valores numéricos no pueden ser negativos")
        return value

    @field_validator("sku")
    @classmethod
    def sku_not_empty(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("El SKU no puede estar vacío")
        return value.strip().upper()


class ProductoUpdate(BaseModel):
    campo: str = Field(description="Campo a modificar: 'entradas', 'salidas', 'mermas'")
    delta: float

    @field_validator("campo")
    @classmethod
    def campo_valido(cls, value: str) -> str:
        v = value.strip().lower()
        if v not in CAMPOS_STOCK:
            raise ValueError(f"Campo inválido. Use uno de: {', '.join(sorted(CAMPOS_STOCK))}")
        return v

    @field_validator("delta")
    @classmethod
    def delta_positivo(cls, value: float) -> float:
        if value <= 0:
            raise ValueError("El delta debe ser positivo")
        return value


class ProductoTransfer(BaseModel):
    tienda_destino: str
    cantidad: float

    @field_validator("tienda_destino")
    @classmethod
    def tienda_destino_valida(cls, value: str) -> str:
        v = value.strip().lower()
        if v not in TIENDAS_VALIDAS:
            raise ValueError(f"Tienda inválida. Use: 'kfes - Plaza España' o 'kfes - Plaza Ramón y Cajal'")
        return value.strip()

    @field_validator("cantidad")
    @classmethod
    def cantidad_positiva(cls, value: float) -> float:
        if value <= 0:
            raise ValueError("La cantidad debe ser positiva")
        return value


class ProductoOut(BaseModel):
    id: str
    tienda: str
    sku: str
    producto: str
    unidad: str
    stock_actual: float
    stock_minimo: float
    stock_maximo: float
    coste_unitario: float
    valor_total: float
    estado: str
    caducidad: str
    fecha_actualizacion: str
