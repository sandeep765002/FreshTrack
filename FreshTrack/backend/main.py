import pandas as pd
import io
from io import StringIO
from typing import List, Optional
from datetime import datetime

from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func

# Local module imports
import models
import schemas
import auth_utils
import database

app = FastAPI(title="FreshTrack - Inbound Receiving System")

# Enable CORS for Angular/React Frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create Database tables on startup
models.Base.metadata.create_all(bind=database.engine)

# ==========================================
# 1. AUTHENTICATION & SESSION MANAGEMENT
# ==========================================

@app.post("/login", response_model=schemas.Token)
async def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(), 
    db: Session = Depends(database.get_db)
):
    """Requirement 3.1: Standard secure login."""
    user = db.query(models.User).filter(
        (models.User.username == form_data.username) | 
        (models.User.email == form_data.username)
    ).first()

    if not user or not auth_utils.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username/email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = auth_utils.create_access_token(
        data={"sub": user.username, "role": user.role, "wh_id": user.warehouse_id}
    )
    return {"access_token": access_token, "token_type": "bearer"}

async def get_current_active_user(
    token: str = Depends(auth_utils.oauth2_scheme), 
    db: Session = Depends(database.get_db)
):
    """Requirement 3.1: Session Management & RBAC logic."""
    payload = auth_utils.decode_token(token)
    username: str = payload.get("sub")
    if username is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session")
    
    user = db.query(models.User).filter(models.User.username == username).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user

# ==========================================
# 2. CENTRAL INBOUND PLANNING (Requirement 3.2)
# ==========================================

@app.post("/admin/ingest-invoice", status_code=status.HTTP_201_CREATED)
async def upload_invoice(
    file: UploadFile = File(...), 
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """Requirement 3.2: Central Admin can upload vendor invoices (CSV)."""
    if current_user.role != "CentralAdmin":
        raise HTTPException(status_code=403, detail="Only Central Admin can ingest invoices")

    content = await file.read()
    df = pd.read_csv(StringIO(content.decode('utf-8')))

    required_cols = ['Invoice_ID', 'Vendor_Name', 'Target_Warehouse_ID', 'Item_SKU', 'Item_Name', 'Expected_Quantity']
    if not all(col in df.columns for col in required_cols):
        raise HTTPException(status_code=400, detail="CSV missing required columns")

    for _, row in df.iterrows():
        warehouse = db.query(models.Warehouse).filter(models.Warehouse.id == str(row['Target_Warehouse_ID'])).first()
        if not warehouse: continue

        invoice = db.query(models.Invoice).filter(models.Invoice.id == str(row['Invoice_ID'])).first()
        if not invoice:
            invoice = models.Invoice(
                id=str(row['Invoice_ID']),
                vendor_name=row['Vendor_Name'],
                target_warehouse_id=str(row['Target_Warehouse_ID']),
                created_at=datetime.utcnow()
            )
            db.add(invoice)
            db.flush()

        line_item = models.InvoiceLine(
            invoice_id=invoice.id,
            sku=str(row['Item_SKU']),
            item_name=row['Item_Name'],
            expected_qty=int(row['Expected_Quantity'])
        )
        db.add(line_item)

    db.commit()
    return {"message": f"Successfully processed invoice lines."}

# ==========================================
# 3. HUB RECEIVING WORKFLOW (Requirement 3.3)
# ==========================================

@app.get("/hub/my-invoices", response_model=List[schemas.InvoiceSchema])
async def get_warehouse_invoices(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """Requirement 3.1 & 3.3: Data Isolation."""
    return db.query(models.Invoice).filter(models.Invoice.target_warehouse_id == current_user.warehouse_id).all()

@app.post("/hub/scan")
async def scan_to_receive(
    sku: str, 
    invoice_id: str, 
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """Requirement 3.3 & 4.0: Atomic Scan-to-Receive + Audit Trail."""
    invoice = db.query(models.Invoice).filter(models.Invoice.id == invoice_id).first()
    if not invoice or invoice.target_warehouse_id != current_user.warehouse_id:
        raise HTTPException(status_code=403, detail="Unauthorized access to this warehouse")

    line = db.query(models.InvoiceLine).filter(
        models.InvoiceLine.invoice_id == invoice_id, 
        models.InvoiceLine.sku == sku
    ).first()

    if not line:
        raise HTTPException(status_code=404, detail="SKU not found in this invoice")

    line.received_qty += 1

    audit_log = models.AuditLog(
        invoice_id=invoice_id,
        sku=sku,
        user_id=current_user.id,
        timestamp=datetime.utcnow(),
        action="SCAN_INCREMENT"
    )
    db.add(audit_log)
    db.commit()
    return {"sku": sku, "received_qty": line.received_qty, "expected_qty": line.expected_qty}

# ==========================================
# 4. REPORTING & ANALYTICS (Requirement 3.4)
# ==========================================

@app.get("/admin/export-reconciliation")
async def export_reconciliation(
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    warehouse_id: Optional[str] = None,
    vendor_name: Optional[str] = None,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """
    Requirement 3.4: Filtered Reconciliation Report (CSV)
    Filters by Date Range, Warehouse, and Vendor. Calculates Variance.
    """
    if current_user.role != "CentralAdmin":
        raise HTTPException(status_code=403, detail="Only Central Admin can export reports")

    # Build filtered query
    query = db.query(
        models.Invoice.id.label("Invoice_ID"),
        models.Invoice.vendor_name.label("Vendor_Name"),
        models.Invoice.target_warehouse_id.label("Warehouse_ID"),
        models.Invoice.created_at.label("Date"),
        models.InvoiceLine.sku.label("Item_SKU"),
        models.InvoiceLine.item_name.label("Item_Name"),
        models.InvoiceLine.expected_qty.label("Expected_Quantity"),
        models.InvoiceLine.received_qty.label("Received_Quantity")
    ).join(models.InvoiceLine)

    if warehouse_id:
        query = query.filter(models.Invoice.target_warehouse_id == warehouse_id)
    if vendor_name:
        query = query.filter(models.Invoice.vendor_name.ilike(f"%{vendor_name}%"))
    if start_date:
        query = query.filter(models.Invoice.created_at >= start_date)
    if end_date:
        query = query.filter(models.Invoice.created_at <= end_date)

    results = query.all()

    # Process with Pandas
    df = pd.DataFrame([r._asdict() for r in results])
    
    if not df.empty:
        # Variance calculation (Requirement 3.4)
        df['Variance'] = df['Expected_Quantity'] - df['Received_Quantity']
    else:
        df = pd.DataFrame(columns=['Invoice_ID', 'Vendor_Name', 'Warehouse_ID', 'Date', 'Item_SKU', 'Item_Name', 'Expected_Quantity', 'Received_Quantity', 'Variance'])

    # Stream file to user
    stream = io.StringIO()
    df.to_csv(stream, index=False)
    response = StreamingResponse(iter([stream.getvalue()]), media_type="text/csv")
    response.headers["Content-Disposition"] = f"attachment; filename=FreshTrack_Report_{datetime.now().strftime('%Y%m%d')}.csv"
    
    return response

# ==========================================
# 5. ADMIN UTILITIES & SEEDING
# ==========================================

@app.post("/admin/create-user", response_model=schemas.UserOut)
async def create_user(
    user: schemas.UserCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """Admin tool for mapping Hub Users to Warehouses (Requirement 3.1)."""
    if current_user.role != "CentralAdmin":
        raise HTTPException(status_code=403, detail="Admin only")
    db_user = models.User(
        username=user.username,
        email=user.email,
        hashed_password=auth_utils.hash_password(user.password),
        role=user.role,
        warehouse_id=user.warehouse_id,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@app.post("/admin/seed")
def seed_demo_data(db: Session = Depends(database.get_db)):
    """Initialize system with demo data."""
    if not db.query(models.Warehouse).filter(models.Warehouse.id == "WH-01").first():
        db.add(models.Warehouse(id="WH-01", name="Central Hub"))
    if not db.query(models.Warehouse).filter(models.Warehouse.id == "WH-02").first():
        db.add(models.Warehouse(id="WH-02", name="North Dock"))
    if not db.query(models.User).filter(models.User.username == "admin").first():
        db.add(models.User(
            username="admin", email="admin@freshtrack.io",
            hashed_password=auth_utils.hash_password("admin123"),
            role="CentralAdmin", warehouse_id="WH-01"
        ))
    if not db.query(models.User).filter(models.User.username == "dock_worker").first():
        db.add(models.User(
            username="dock_worker", email="dock@freshtrack.io",
            hashed_password=auth_utils.hash_password("dock123"),
            role="HubUser", warehouse_id="WH-01"
        ))
    if not db.query(models.Invoice).filter(models.Invoice.id == "INV-2024-001").first():
        db.add(models.Invoice(
            id="INV-2024-001", vendor_name="FreshFarms Co.",
            target_warehouse_id="WH-01", created_at=datetime.utcnow()
        ))
        db.flush()
        db.add_all([
            models.InvoiceLine(invoice_id="INV-2024-001", sku="SKU-APPLE-01", item_name="Fuji Apples (5kg)", expected_qty=20),
            models.InvoiceLine(invoice_id="INV-2024-001", sku="SKU-MANGO-02", item_name="Alphonso Mangoes (12pk)", expected_qty=15),
            models.InvoiceLine(invoice_id="INV-2024-001", sku="SKU-BERRY-03", item_name="Strawberries (punnet)", expected_qty=30),
            models.InvoiceLine(invoice_id="INV-2024-001", sku="SKU-CITRUS-04", item_name="Navel Oranges (3kg)", expected_qty=25),
        ])
    db.commit()
    return {"message": "Seeded admin/admin123 (CentralAdmin), dock_worker/dock123 (HubUser), INV-2024-001"}

@app.get("/admin/reconciliation-report/{invoice_id}")
async def get_reconciliation_report(
    invoice_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """Requirement 3.4: Per-invoice reconciliation report (JSON)."""
    if current_user.role != "CentralAdmin":
        raise HTTPException(status_code=403, detail="Access denied")

    results = db.query(
        models.Invoice.id.label("Invoice_ID"),
        models.Invoice.vendor_name.label("Vendor_Name"),
        models.Invoice.target_warehouse_id.label("Warehouse_ID"),
        models.InvoiceLine.sku.label("SKU"),
        models.InvoiceLine.item_name.label("Item_Name"),
        models.InvoiceLine.expected_qty.label("Expected_Quantity"),
        models.InvoiceLine.received_qty.label("Received_Quantity"),
    ).join(models.InvoiceLine).filter(models.Invoice.id == invoice_id).all()

    if not results:
        raise HTTPException(status_code=404, detail="Invoice not found or has no lines")

    return [
        {**r._asdict(), "Variance": r.Expected_Quantity - r.Received_Quantity}
        for r in results
    ]


@app.get("/hub/invoices/{inv_id}/lines", response_model=List[schemas.InvoiceLineOut])
async def get_invoice_lines(
    inv_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    invoice = db.query(models.Invoice).filter(models.Invoice.id == inv_id).first()
    if not invoice or invoice.target_warehouse_id != current_user.warehouse_id:
        raise HTTPException(status_code=403, detail="Unauthorized")
    return db.query(models.InvoiceLine).filter(models.InvoiceLine.invoice_id == inv_id).all()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)