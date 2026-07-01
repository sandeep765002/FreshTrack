from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime


# --- Auth ---
class Token(BaseModel):
    access_token: str
    token_type: str


# --- Warehouse ---
class WarehouseCreate(BaseModel):
    id: str
    name: str


class Warehouse(WarehouseCreate):
    model_config = {"from_attributes": True}


# --- User ---
class UserCreate(BaseModel):
    username: str
    password: str
    role: str
    warehouse_id: str
    email: Optional[str] = None


class UserOut(BaseModel):
    id: int
    username: str
    role: str
    warehouse_id: str
    email: Optional[str] = None
    model_config = {"from_attributes": True}


# --- Invoice ---
class InvoiceSchema(BaseModel):
    id: str
    vendor_name: str
    target_warehouse_id: str
    model_config = {"from_attributes": True}


# --- Invoice Line ---
class InvoiceLineOut(BaseModel):
    id: int
    invoice_id: str
    sku: str
    item_name: str
    expected_qty: int
    received_qty: int
    model_config = {"from_attributes": True}


# --- Scan ---
class ScanResponse(BaseModel):
    sku: str
    received_qty: int
    expected_qty: int


# --- Report ---
class ReportItem(BaseModel):
    Invoice_ID: str
    SKU: str
    Item_Name: str
    Expected: int
    Received: int
    Variance: int


# --- Audit ---
class AuditOut(BaseModel):
    id: int
    timestamp: Optional[datetime]
    invoice_id: str
    sku: str
    user_id: int
    action: str
    model_config = {"from_attributes": True}
