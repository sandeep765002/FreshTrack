from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, func
from sqlalchemy.orm import declarative_base

Base = declarative_base()


class Warehouse(Base):
    __tablename__ = "warehouses"
    id = Column(String, primary_key=True)
    name = Column(String, nullable=False)


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, autoincrement=True)
    username = Column(String, unique=True, nullable=False)
    email = Column(String, unique=True, nullable=True)
    hashed_password = Column(String, nullable=False, default="")
    role = Column(String, nullable=False)          # 'CentralAdmin' or 'HubUser'
    warehouse_id = Column(String, ForeignKey("warehouses.id"))


class Invoice(Base):
    __tablename__ = "invoices"
    id = Column(String, primary_key=True)          # Invoice_ID
    vendor_name = Column(String, nullable=False)
    target_warehouse_id = Column(String, ForeignKey("warehouses.id"))
    created_at = Column(DateTime, default=func.now())


class InvoiceLine(Base):
    __tablename__ = "invoice_lines"
    id = Column(Integer, primary_key=True, autoincrement=True)
    invoice_id = Column(String, ForeignKey("invoices.id"), nullable=False)
    sku = Column(String, nullable=False)
    item_name = Column(String, nullable=False)
    expected_qty = Column(Integer, nullable=False)
    received_qty = Column(Integer, default=0)


class AuditLog(Base):
    __tablename__ = "audit_log"
    id = Column(Integer, primary_key=True, autoincrement=True)
    timestamp = Column(DateTime, default=func.now())
    invoice_id = Column(String, nullable=False)
    sku = Column(String, nullable=False)
    user_id = Column(Integer, nullable=False)
    action = Column(String, nullable=False)        # 'SCAN_INCREMENT'
