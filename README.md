# MIS2001 Individual Assignment 3 — Containerized Sales Analytics Stack

A three-tier demo application (web UI → REST API → relational database) that is
fully containerized with Docker and continuously integrated / delivered with
GitHub Actions.

The dashboard shows monthly revenue, the product leaderboard, customer
demographics and the latest rows of the `orders` table. Every number is
aggregated by PostgreSQL — there is no mock data layer in the application code.

---

## 1. Architecture

```
┌──────────────────────────────┐      ┌──────────────────────────────┐      ┌────────────────────┐
│  frontend (tier 1)           │      │  backend (tier 2)            │      │  db (tier 3)       │
│  React 18 + Vite             │      │  FastAPI + SQLAlchemy 2.0    │      │  PostgreSQL 16     │
│  built with Node 20          │─────▶│  uvicorn, non-root user      │─────▶│  volume: db-data   │
│  served by nginx 1.27        │ /api │  :8000                       │ 5432 │  :5432 (host 5433) │
│  :80 (host 8080)             │      │                              │      │                    │
└──────────────────────────────┘      └──────────────────────────────┘      └────────────────────┘
        browser                     nginx reverse-proxies /api            SQLAlchemy + psycopg 3
```

* **Tier 1 — `frontend/`**: static SPA. nginx serves the built assets *and*
  reverse-proxies `/api/*` to the backend, so the browser only ever talks to one
  origin (no CORS, no hard-coded API host in the bundle).
* **Tier 2 — `backend/`**: stateless FastAPI service. All settings come from
  environment variables; it waits for the database, creates the schema and seeds
  a deterministic demo dataset on first start.
* **Tier 3 — `db/`**: PostgreSQL with a named volume, so data survives
  `docker compose restart` / `down` (but not `down -v`).

### Repository layout

```
.
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app, routes, lifespan bootstrap
│   │   ├── config.py        # env-driven settings (pydantic-settings)
│   │   ├── db.py            # engine, session factory, wait-for-db, init_db
│   │   ├── models.py        # customers / products / orders ORM models
│   │   ├── queries.py       # all analytics aggregations (pure SQL)
│   │   ├── schemas.py       # request/response models
│   │   └── seed.py          # deterministic demo dataset
│   ├── tests/               # pytest contract tests (run against real Postgres)
│   ├── Dockerfile
│   └── requirements*.txt
├── frontend/
│   ├── src/                 # React components
│   ├── nginx.conf           # static hosting + /api reverse proxy
│   └── Dockerfile           # multi-stage: node build → nginx runtime
├── .github/workflows/ci-cd.yml
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 2. Quick start (deployment from a fresh clone)

Requirements: Docker Engine 24+ with the Compose v2 plugin. Nothing else — Node
and Python run inside the images.

```bash
git clone https://github.com/Lawrenceluo827/MIS-HW3.git
cd MIS-HW3

# optional: copy the sample env if the default ports are already taken
cp .env.example .env

docker compose up -d --build --wait
```

Then open:

| What | URL |
|---|---|
| Dashboard UI | http://localhost:8080 |
| API docs (Swagger) | http://localhost:8000/api/docs |
| API health | http://localhost:8000/api/health |
| PostgreSQL from the host | `psql -h localhost -p 5433 -U sales -d sales` |

The first start seeds 15,000 customers / 48,000 orders across two years, which
takes a few seconds. `--wait` returns only after all three health checks pass.

Useful commands:

```bash
docker compose ps                 # status + health of the three containers
docker compose logs -f backend    # follow the API logs
docker compose down               # stop (data stays in the volume)
docker compose down -v            # stop and wipe the database volume
docker compose up -d --build      # rebuild after a code change
```

### Special settings for local deployment

The application needs **no manual configuration** with the defaults. These are
the only knobs, all optional, all set in `.env` (see `.env.example`):

| Variable | Default | Why you might change it |
|---|---|---|
| `FRONTEND_HOST_PORT` | `8080` | 8080 is already used by another service |
| `BACKEND_HOST_PORT` | `8000` | same |
| `POSTGRES_HOST_PORT` | `5433` | avoid clashing with a local PostgreSQL on 5432 |
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | `sales` | custom database credentials |
| `CORS_ORIGINS` | `http://localhost:8080,...` | you serve the UI from another origin |
| `SEED_ON_STARTUP` | `true` | set to `false` to start with an empty database |
| `SEED_CUSTOMERS` / `SEED_ORDERS` | `15000` / `48000` | smaller dataset for a laptop |
| `CURRENT_YEAR` | `2026` | the reported year (compared against the previous one) |

Notes:

* Ports `8000` and `5433` are published for debugging only. Container-to-container
  traffic stays on the internal `appnet` bridge network.
* On Windows/macOS, Docker Desktop must be running. On Linux, add your user to the
  `docker` group or prefix commands with `sudo`.
* The dataset is generated from a fixed seed, so every clone produces exactly the
  same dashboard.

---

## 3. API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | liveness + database probe (used by Docker health checks and CD) |
| GET | `/api/dashboard` | everything the UI needs in one round trip |
| GET | `/api/summary` | headline KPIs with year-over-year growth |
| GET | `/api/monthly-sales` | revenue / orders / AOV per month, current vs previous year |
| GET | `/api/top-products?limit=10` | product leaderboard by revenue |
| GET | `/api/demographics` | customers and revenue by age, gender, region |
| GET | `/api/products` | product catalogue (used by the write form) |
| GET | `/api/orders?limit=8` | most recent orders straight from the DB |
| POST | `/api/orders` | insert an order — the write path that proves persistence |

```bash
curl -X POST http://localhost:8000/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"product_id": 1, "quantity": 2, "region": "Europe",
       "age_group": "25-34", "gender": "Female", "channel": "web"}'
```

---

## 4. Continuous integration & delivery

`.github/workflows/ci-cd.yml` runs on every pull request and on every push to
`main` (plus manual `workflow_dispatch`):

| Job | Trigger | What it does |
|---|---|---|
| **API tests (pytest)** | PR + push | starts a PostgreSQL 16 **service container**, installs the backend, runs the contract tests |
| **Compose build & smoke test** | PR + push | `docker compose config` lint, `up -d --build --wait`, then hits the stack through nginx: `/api/health`, `/api/dashboard`, the static page and `POST /api/orders` |
| **Publish images to GHCR** | push to `main` only | builds both images with BuildKit and pushes `ghcr.io/lawrenceluo827/mis-hw3-backend` and `-frontend`, tagged `latest` + commit SHA |
| **Deploy to server** | push to `main`, opt-in | SSHes into the target host and runs `docker compose pull && up -d` |

The smoke-test job is the CI/CD contract of this repository: if it is green, the
same source produces a working three-tier deployment.

### Enabling the optional remote deployment

1. Prepare a host with Docker and the Compose plugin, and clone this repository
   there (e.g. `/opt/mis2001-ass3`).
2. Add repository **secrets**: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`.
3. Add repository **variables**: `DEPLOY_ENABLED=true`, `DEPLOY_PATH=/opt/mis2001-ass3`.
4. Replace the `build:` blocks in `docker-compose.yml` with the published images:

   ```yaml
   backend:
     image: ghcr.io/lawrenceluo827/mis-hw3-backend:latest
   frontend:
     image: ghcr.io/lawrenceluo827/mis-hw3-frontend:latest
   ```

Until `DEPLOY_ENABLED` is set the job is skipped, so the workflow stays green.

---

## 5. Local development without Docker (optional)

```bash
# database
docker compose up -d db

# API
cd backend
python -m venv .venv && . .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt -r requirements-dev.txt
export DATABASE_URL=postgresql+psycopg://sales:sales@localhost:5433/sales
uvicorn app.main:app --reload --port 8000

# UI (second terminal)
cd frontend
npm install
npm run dev        # http://localhost:5173, proxies /api to 127.0.0.1:8000
```

Run the tests the same way (`python -m pytest` from `backend/`, with `DATABASE_URL`
pointing at a reachable database).

---

## 6. How the submission maps to the requirements

| Requirement | Where |
|---|---|
| a) repository accessible to instructor & TA | collaborators added on GitHub |
| b) frontend + backend + database | `frontend/`, `backend/`, `db` service |
| c) pull-request history for the containerization step | PR that introduces the Dockerfiles and compose file |
| d) Dockerfile / compose showing component separation | `frontend/Dockerfile`, `backend/Dockerfile`, `docker-compose.yml` |
| e) workflow with appropriate triggers and actions | `.github/workflows/ci-cd.yml` |
| f) successful Actions history | green runs of the four jobs above |
| g) deployable after cloning | `docker compose up -d --build --wait` only |
| h) special local settings documented | section 2 above and `.env.example` |
