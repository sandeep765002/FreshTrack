import sys
import os

# This line tells Python to look into the current directory for the 'backend' folder
sys.path.append(os.getcwd())

from backend.database import SessionLocal, engine
from backend.models import Base, User, Warehouse
from backend.auth_utils import hash_password

# 1. Create the tables in the database (if they don't exist yet)
print("Creating database tables...")
Base.metadata.create_all(bind=engine)

db = SessionLocal()

try:
    # 2. Create a Warehouse
    # Check if it already exists to avoid errors on re-run
    existing_wh = db.query(Warehouse).filter(Warehouse.id == "WH-DELHI-01").first()
    if not existing_wh:
        wh = Warehouse(id="WH-DELHI-01", name="North Regional Hub")
        db.add(wh)
        print("Warehouse created.")

    # 3. Create a Hub User
    existing_user = db.query(User).filter(User.username == "dock_worker").first()
    if not existing_user:
        user = User(
            username="dock_worker",
            email="worker@freshtrack.com",
            hashed_password=hash_password("Warehouse2024!"),
            role="HubUser",
            warehouse_id="WH-DELHI-01"
        )
        db.add(user)
        print("Hub User created.")
    
    # 4. Create a Central Admin (Needed for Requirement 3.2 Invoice Upload)
    existing_admin = db.query(User).filter(User.username == "admin").first()
    if not existing_admin:
        admin = User(
            username="admin",
            email="admin@freshtrack.com",
            hashed_password=hash_password("AdminPass123!"),
            role="CentralAdmin",
            warehouse_id=None # Admins aren't tied to one warehouse
        )
        db.add(admin)
        print("Central Admin created.")

    db.commit()
    print("\n--- System Initialized Successfully ---")
    print("Hub User: dock_worker / Warehouse2024!")
    print("Admin: admin / AdminPass123!")

except Exception as e:
    print(f"Error: {e}")
    db.rollback()
finally:
    db.close()