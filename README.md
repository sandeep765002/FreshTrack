# FreshTrack — Inbound Receiving System

A warehouse inbound receiving application with a FastAPI backend and a React + TypeScript frontend.

---

## Prerequisites

Make sure the following are installed on your machine before starting:

| Tool | Version | Download |
|------|---------|----------|
| Python | 3.10 + | https://www.python.org/downloads/ |
| Node.js | 18 + | https://nodejs.org/ |
| npm | 9 + | Included with Node.js |

Verify your installations:
```bash
python --version
node --version
npm --version
```

---

## Project Structure

```
FreshTrack/
├── run_setup.py          # One-time DB seed script
├── backend/
│   ├── main.py           # FastAPI application entry point
│   ├── database.py       # SQLite connection (freshtrack.db)
│   ├── models.py         # SQLAlchemy ORM models
│   ├── schemas.py        # Pydantic request/response schemas
│   ├── auth_utils.py     # JWT auth helpers
│   └── requirements.txt  # Python dependencies
└── frontend/
    ├── package.json      # Node dependencies
    ├── vite.config.ts    # Vite dev server config
    └── src/              # React source files
```

---

## Setup & Run

### Step 1 — Backend

Open a terminal and navigate to the `FreshTrack` folder:

```bash
cd "FreshTrack/backend"
```

**Create and activate a virtual environment:**

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# macOS / Linux
python -m venv venv
source venv/bin/activate
```

**Install Python dependencies:**

```bash
pip install -r requirements.txt
```

**Seed the database (run once):**

Go back to the `FreshTrack` root folder first:

```bash
cd ..
python run_setup.py
```

This creates `freshtrack.db` and inserts the default warehouse and user accounts (see [Default Credentials](#default-credentials)).

**Start the backend server:**

```bash
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API is now running at `http://localhost:8000`.  
Interactive docs: `http://localhost:8000/docs`

---

### Step 2 — Frontend

Open a **new** terminal and navigate to the frontend folder:

```bash
cd "FreshTrack/frontend"
```

**Install Node dependencies:**

```bash
npm install
```

**Start the development server:**

```bash
npm run dev
```

The frontend is now running at `http://localhost:5173`.

---

## Default Credentials

| Role | Username | Password |
|------|----------|----------|
| Hub User | `dock_worker` | `Warehouse2024!` |
| Central Admin | `admin` | `AdminPass123!` |

> **Security note:** Change these passwords immediately in any environment accessible outside your local machine.

---

## Production Deployment

### Backend

Build and serve with a production ASGI server:

```bash
pip install gunicorn
gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

> For production, replace the SQLite database (`freshtrack.db`) with PostgreSQL or MySQL by updating `SQLALCHEMY_DATABASE_URL` in `backend/database.py`.

### Frontend

Build a static production bundle:

```bash
cd frontend
npm run build
```

The output is in `frontend/dist/`. Serve it with any static host (Nginx, Vercel, Netlify, GitHub Pages, etc.) or point your backend to serve it directly.

**Preview the production build locally:**

```bash
npm run preview
```

---

## Environment Variables (Optional)

To customise the backend without editing source files, set these environment variables before starting the server:

| Variable | Default | Description |
|----------|---------|-------------|
| `SECRET_KEY` | hardcoded fallback | JWT signing secret — **must be changed in production** |
| `DATABASE_URL` | `sqlite:///./freshtrack.db` | SQLAlchemy-compatible DB connection string |

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `ModuleNotFoundError` on backend start | Make sure the virtual environment is activated and `pip install -r requirements.txt` was run |
| `npm: command not found` | Install Node.js from https://nodejs.org/ |
| Frontend can't reach the API | Confirm the backend is running on port `8000` and CORS is not blocked |
| `freshtrack.db` already exists errors on `run_setup.py` | Safe to ignore — the script skips existing records |
| Port already in use | Change the port: `uvicorn main:app --port 8001` / `npm run dev -- --port 5174` |
