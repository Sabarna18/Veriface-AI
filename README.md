# VeriFace AI

AI-powered face recognition attendance for classrooms and organizations.

**VeriFace AI** uses DeepFace ArcFace embeddings to register users, verify identities through a webcam or uploaded image, and record duplicate-safe daily attendance. It provides a classroom-based React interface, JWT-protected administration, SQLAlchemy database storage, and optional Supabase object storage for face images.

[Live application](https://veriface-ai-ithe.vercel.app) · [GitHub repository](https://github.com/Sabarna18/Veriface-AI) · [Latest release](https://github.com/Sabarna18/Veriface-AI/releases/latest)

---

## Features

### Face recognition
- ArcFace facial embedding generation with OpenCV detection.
- Cosine-distance identity matching with a configurable threshold.
- Embedding metadata and in-memory cached embeddings.
- Embedded model-version validation to detect outdated face data.
- JPG, JPEG, and PNG registration support.

### Attendance
- Classroom-scoped face verification.
- One attendance entry per user, classroom, and date.
- Daily attendance and historical attendance views.
- Attendance lookup by date and complete classroom history.
- Per-user day-wise present/absent status.
- Protected admin actions for removing today's or historical records.

### Classroom and user management
- Classroom listing and classroom-scoped user views.
- Admin-only classroom creation and deletion.
- Student registration with user ID and face image.
- Admin-only single, multiple, and bulk user deletion.
- Face image deletion in Supabase Storage during user cleanup.
- Public user and face-image lookup within a classroom.

### Administration and security
- JWT-based administrator authentication.
- OAuth2 password login flow.
- Protected registration, classroom management, user deletion, and attendance deletion routes.
- Environment-based CORS configuration.
- Active-admin and role validation.
- Non-root containers and Nginx reverse proxying.

### Frontend experience
- React 19 and React Router interface.
- Webcam capture and image upload flows.
- Classroom dashboard and navigation.
- Today, date-specific, and all-records attendance modes.
- User details and attendance status views.
- Loading states, result feedback, and toast-ready UI components.
- Responsive Tailwind CSS styling.

---

## Technology Stack

| Area | Technologies |
| --- | --- |
| Backend | Python 3.13, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy, Alembic |
| Face recognition | DeepFace, ArcFace, OpenCV, NumPy |
| Authentication | OAuth2PasswordBearer, python-jose JWT, Passlib Argon2/Bcrypt |
| Database | SQLite for local development or PostgreSQL-compatible databases such as Neon |
| Face image storage | Supabase Storage |
| Frontend | React 19, Vite 7, React Router 8, Tailwind CSS 4 |
| Web server | Nginx |
| Containers | Docker, Docker Compose |
| Package management | uv for Python, npm for frontend |
| Testing and quality | Pytest, Ruff, Black, MyPy, ESLint |
| CI/CD | GitHub Actions, GHCR, Trivy, Gitleaks, pip-audit, npm audit |

---

## Architecture

```text
Browser / React
      |
      |  /api/*
      v
Nginx reverse proxy
      |
      v
FastAPI backend (:8002)
      |
      +--> SQLAlchemy / PostgreSQL or SQLite
      |
      +--> Supabase Storage (face images)
      |
      +--> DeepFace / ArcFace (embeddings)
```

The backend is organized into API routers, core recognition and security logic, SQLAlchemy models, Pydantic schemas, utilities, and Alembic migrations.

```text
.
├── backend/
│   ├── src/
│   │   ├── api/          # FastAPI route modules
│   │   ├── core/         # Recognition, auth, config, dependencies
│   │   ├── db/           # SQLAlchemy engine and models
│   │   ├── schemas/      # Request/response models
│   │   └── utils/        # Storage, image, file, and time helpers
│   ├── migrations/       # Alembic database migrations
│   ├── scripts/          # Administration, migration, and verification tools
│   ├── tests/            # Pytest backend suite
│   ├── Dockerfile
│   └── pyproject.toml
├── frontend/
│   └── src/
│       ├── api/          # Public and admin API clients
│       ├── auth/         # Auth context and protected routes
│       ├── components/   # Shared UI, camera, layout, and tables
│       ├── context/      # Classroom state
│       ├── hooks/        # Reusable data and UI hooks
│       └── pages/        # Application routes
├── nginx/
│   ├── Dockerfile
│   └── nginx.conf
├── scripts/
│   ├── check_project.sh
│   ├── check_backend.sh
│   ├── backend_ci.sh
│   ├── frontend.sh
│   └── docker.sh
├── .github/workflows/
├── compose.yml
├── compose.dev.yml
├── compose.ci.yml
└── Makefile
```

---

## Requirements

Choose one setup method:

- **Docker:** Docker Engine/Desktop and Docker Compose.
- **Native development:** Python 3.13+, `uv`, Node.js 22+, npm.

For face storage and shared database deployments, you also need:

- A SQLAlchemy-compatible database URL.
- A Supabase project, service-role key, and storage bucket.

---

## Environment Configuration

Create `backend/.env` for local or production development. The backend requires these settings:

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | SQLAlchemy URL, for example PostgreSQL or SQLite |
| `SECRET_KEY` | Yes | Secret used to sign JWT access tokens |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service-role key; keep it server-only |
| `SUPABASE_BUCKET` | No | Face image bucket, default `face-images` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | JWT lifetime, default `30` |
| `APP_NAME` | No | API application name |
| `ENVIRONMENT` | No | Runtime environment label |
| `DEBUG` | No | FastAPI debug mode |
| `API_ROOT_PATH` | No | FastAPI root path, default `/api/v1` |
| `CORS_ORIGINS` | No | JSON-compatible allowed origins |
| `MODEL_NAME` | No | Recognition model name, default `ArcFace` |
| `DETECTOR_BACKEND` | No | DeepFace detector, default `opencv` |
| `DISTANCE_METRIC` | No | Matching metric, default `cosine` |
| `MATCH_THRESHOLD` | No | Cosine-distance threshold, default `0.50` |
| `EMBEDDING_VERSION` | No | Embedding compatibility version |

Example local development file:

```dotenv
APP_NAME="VeriFace AI"
ENVIRONMENT=development
DEBUG=true

DATABASE_URL=sqlite:///./data/veriface.db
SECRET_KEY=replace-with-a-long-random-secret
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-server-side-service-role-key
SUPABASE_BUCKET=face-images

CORS_ORIGINS=["http://localhost:5173","http://localhost:8080","http://localhost"]
MATCH_THRESHOLD=0.50
EMBEDDING_VERSION=arcface_v1
MODEL_NAME=ArcFace
DETECTOR_BACKEND=opencv
DISTANCE_METRIC=cosine
```

Set `VITE_API_URL` in `frontend/.env` when the frontend should call an API origin other than `/api`:

```dotenv
VITE_API_URL=http://localhost:8002
```

Never expose `SUPABASE_SERVICE_ROLE_KEY`, `SECRET_KEY`, or production database credentials in frontend variables or committed files.

---

## Local Development

### Docker Compose

Start the production-shaped stack locally:

```bash
cp backend/.env.ci backend/.env
# Replace CI placeholders with real local credentials before starting.
docker compose -f compose.yml -f compose.dev.yml up --build
```

Local endpoints:

| Service | URL |
| --- | --- |
| Web application | http://localhost:8080 |
| API through Nginx | http://localhost:8080/api |
| Direct FastAPI | http://localhost:8002 |
| Swagger UI | http://localhost:8002/docs |
| OpenAPI JSON | http://localhost:8002/openapi.json |
| Health | http://localhost:8002/health/ |

The development override exposes backend source and migration directories into the container. Stop and clean the stack with:

```bash
docker compose -f compose.yml -f compose.dev.yml down --volumes
```

### Native backend

```bash
cd backend

# Install Python 3.13 dependencies, including development tools
uv sync --extra dev

# Apply database migrations
uv run alembic upgrade head

# Start the API
uv run uvicorn server:app --app-dir src --host 0.0.0.0 --port 8002 --reload
```

If `DATABASE_URL` uses SQLite, the database file can be local. For PostgreSQL, create the database and run migrations before starting the application.

### Native frontend

```bash
cd frontend
npm ci
npm run dev
```

Vite serves the application on `http://localhost:5173` by default. The frontend uses `/api` unless `VITE_API_URL` is set.

---

## Database Setup and Migrations

Database schema changes are managed by Alembic:

```bash
cd backend
uv run alembic upgrade head
uv run alembic current
uv run alembic history
```

Create a migration after model changes:

```bash
cd backend
uv run alembic revision --autogenerate -m "describe the change"
```

The Docker entrypoint can wait for database availability and run migrations automatically. Production-style container environment settings include:

```dotenv
WAIT_FOR_DATABASE=true
RUN_MIGRATIONS=true
RUN_LEGACY_MIGRATION=false
```

Migration and legacy database helper scripts are available under `backend/scripts/`:

- `migrate_sqlite.py`
- `migrate_sqlite_to_postgres.py`
- `migrate_faces_to_supabase.py`
- `verify_migration.py`
- `db_summary.py`

Run helper scripts only with a reviewed backup and the intended environment variables.

---

## Face Registration and Recognition Flow

1. An administrator logs in and opens a classroom registration page.
2. The administrator enters a user ID and uploads a face image.
3. FastAPI validates the JPG/JPEG/PNG extension.
4. DeepFace generates an ArcFace embedding.
5. The face image is uploaded to Supabase Storage.
6. The user, classroom, face storage key, model, and embedding version are stored in the database.
7. A scan opens a camera or upload view and submits the user ID and live image.
8. DeepFace generates an embedding for the input image.
9. The backend downloads the stored face image, generates or retrieves its embedding, and compares it using cosine distance.
10. If the distance is within `MATCH_THRESHOLD`, the backend marks attendance once for the user and current date.
11. Repeated scans return an already-marked response instead of creating duplicate records.

If the stored embedding version differs from the current application version, the API returns `OUTDATED_EMBEDDING`; re-registration is required.

---

## API Overview

The API is exposed at `/api/*` by Nginx and mounted by FastAPI routers.

### Health

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/health/` | Public |
| `GET` | `/` | Public |

### Authentication

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/auth/login/` | Public |
| `GET` | `/auth/me/` | Admin |

The login endpoint accepts form fields `username` and `password` and returns a Bearer token.

### Classrooms

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/classrooms/` | Public |
| `GET` | `/classrooms/{classroom_id}/users/` | Public |
| `GET` | `/classrooms/{classroom_id}/attendance/today/` | Public |
| `POST` | `/classrooms/create/` | Admin |
| `DELETE` | `/classrooms/{classroom_id}/` | Admin |

### Registration and users

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/register/` | Admin |
| `GET` | `/register/users/` | Admin |
| `GET` | `/users/{user_id}/` | Public |
| `GET` | `/users/` | Public |
| `GET` | `/users/{user_id}/image/` | Public |
| `DELETE` | `/users/admin/{user_id}/` | Admin |
| `POST` | `/users/admin/delete-multiple/` | Admin |
| `DELETE` | `/users/admin/delete-all/` | Admin |

### Recognition and attendance

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/recognize/` | Public |
| `POST` | `/attendance/mark/{user_id}/` | Public |
| `GET` | `/attendance/today/` | Public |
| `GET` | `/attendance/by-date/` | Public |
| `GET` | `/attendance/all/` | Public |
| `GET` | `/attendance/status/{user_id}/` | Public |
| `DELETE` | `/attendance/admin/today/{user_id}/` | Admin |
| `DELETE` | `/attendance/admin/today/` | Admin |
| `DELETE` | `/attendance/admin/user/{user_id}/` | Admin |

Interactive API documentation is available through FastAPI at `/docs` when the backend is directly reachable.

---

## Development Commands

### Make targets

| Command | Description |
| --- | --- |
| `make check` | Run backend and frontend project verification |
| `make backend` | Run backend lint, formatting, tests, and database checks |
| `make frontend` | Run frontend lint and production build |
| `make clean` | Remove caches and build artifacts |

### Backend validation

```bash
cd backend
uv sync --frozen --extra dev
uv run ruff check .
uv run ruff format --check .
uv run pytest -v
uv run mypy src
uv run alembic check
```

Backend verification temporarily uses `backend/.env.ci`, restores a developer `.env`, and prevents CI credentials from leaking into local configuration.

### Frontend validation

```bash
cd frontend
npm ci
npm run lint
npm run typecheck
npm run build
npm run verify
```

Note: `npm run typecheck` uses `tsc --noEmit` even though the application source is primarily JSX.

### Repository verification

```bash
./scripts/check_project.sh
./scripts/check_backend.sh
./scripts/frontend.sh
```

---

## Testing

Backend tests use Pytest and the HTTP test client. The suite covers backend areas including authentication, attendance, camera utilities, registration, and recognition.

```bash
cd backend
cp .env.ci .env
uv run pytest -v
rm -f .env
```

If you have a real local `.env`, back it up before copying `.env.ci`; `scripts/check_backend.sh` handles backup and restoration automatically.

Testing utilities in `testing/` include bulk registration and JSON fixture generation.

---

## Docker Deployment

### Local production-shaped stack

```bash
docker compose -f compose.yml up --build
```

The base stack:

- Builds the FastAPI backend image.
- Builds a multi-stage React/Nginx web image.
- Runs the web service on host port `80`, mapped to Nginx port `8000`.
- Exposes the backend only inside the Compose network on port `8002`.
- Persists application data, backend models, DeepFace weights, and logs in named volumes.
- Runs health checks for both backend and web services.

The web container proxies `/api/*` to `backend:8002`.

### Development stack

```bash
docker compose \
  -f compose.yml \
  -f compose.dev.yml \
  up --build
```

Development ports:

| Service | Host port |
| --- | --- |
| React/Nginx web | `8080` |
| FastAPI | `8002` |

The development override mounts backend source and migrations for faster iteration.

### Docker stack verification

```bash
./scripts/docker.sh
```

The script validates the Compose configuration, builds the images, starts the stack with CI environment values, waits for health checks, prints diagnostics on failure, and removes its test resources.

Docker validation in CI uses `compose.yml` plus `compose.ci.yml`. CI mode:

- Skips database wait checks.
- Skips Alembic migrations.
- Skips legacy database migration.
- Uses `backend/.env.ci` placeholders.
- Runs backend and web health checks.

---

## Deployment

### Frontend on Vercel

The repository includes `frontend/vercel.json` to rewrite every route to `index.html`, supporting React Router client-side routes.

1. Import the GitHub repository in Vercel.
2. Set the project root to `frontend`.
3. Set `VITE_API_URL` to the public backend URL or API prefix.
4. Deploy.

For the Vercel rewrite to reach an external API, configure CORS on the backend and ensure `CORS_ORIGINS` includes the deployed frontend origin.

### Backend hosting

Deploy the backend using the container image or a Python host:

1. Configure a PostgreSQL database or another supported SQLAlchemy database.
2. Create the required Supabase Storage bucket.
3. Set `DATABASE_URL`, `SECRET_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and CORS variables.
4. Run `uv run alembic upgrade head`.
5. Start Uvicorn on port `8002` or the platform-provided `PORT`.

Container startup validates required environment variables, waits for the database when enabled, runs Alembic when enabled, optionally migrates a legacy SQLite database, and starts Uvicorn.

### GitHub Container Registry release

Pushing a tag such as `v1.0.6` triggers the release workflow:

```bash
git tag v1.0.6
git push origin v1.0.6
```

The workflow builds and pushes:

- `ghcr.io/<owner>/veriface-ai-backend`
- `ghcr.io/<owner>/veriface-ai-web`

Images receive semantic version tags, major/minor tags, `latest`, and SHA tags. Release builds also generate build attestations, SBOMs, and GitHub release deployment assets.

To rerun release preparation manually, use the GitHub Actions **Release** workflow's dispatch action.

---

## CI and Automation

GitHub Actions provides separate validation gates:

| Workflow | Trigger | Responsibility |
| --- | --- | --- |
| CI | Pushes and pull requests | Backend tests/lint and frontend lint/build |
| Docker Verification | Backend, frontend, Nginx, Compose, or script changes | Build and health-check the container stack |
| Security | Main/develop pushes, pull requests, weekly schedule | Dependency audits, Trivy, Gitleaks, security summaries |
| Release | `v*` tags or manual dispatch | Publish versioned backend and web container images |
| Cleanup Registry | Schedule or manual dispatch | Remove untagged GHCR package versions |
| Cloud Activity | Schedule or manual dispatch | Record latest release activity data |

CI uses Python 3.13 and Node.js 22. Workflows cancel older in-progress runs for the same branch or workflow.

---

## Operational Scripts

| Script | Purpose |
| --- | --- |
| `scripts/check_project.sh` | Complete backend and frontend verification |
| `scripts/check_backend.sh` | Backend dependency sync, lint, formatting, tests, migration check, and environment restoration |
| `scripts/backend_ci.sh` | CI-only backend validation |
| `scripts/frontend.sh` | Frontend dependency install, ESLint, and build |
| `scripts/docker.sh` | Compose build, startup, health, diagnostics, and cleanup |
| `backend/scripts/create_admin.py` | Create or update an admin account |
| `backend/scripts/remove_admin.py` | Remove an admin account |
| `backend/scripts/preload_models.py` | Preload DeepFace model weights |
| `backend/scripts/build_embeddings.py` | Generate face embeddings |

Do not run administrative scripts against production until reviewing their database targets and credentials.

---

## Troubleshooting

### Backend fails to start
- Confirm `DATABASE_URL`, `SECRET_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` are set.
- Use container service names rather than `localhost` inside Docker networks.
- Check that the database is reachable and run Alembic migrations.

### Docker backend cannot reach the database
- Set `WAIT_FOR_DATABASE=true` and verify host/port values.
- For container-to-container PostgreSQL, use the Compose service name, not `localhost`.
- External managed databases should allow the deployment host's IP or network.

### Face registration says no embedding was generated
- Use a clear, front-facing JPG/JPEG/PNG image.
- Confirm DeepFace weights can be downloaded or are cached.
- Check storage and network access to Supabase.

### Recognition always fails
- Confirm `MATCH_THRESHOLD` fits the selected model and metric.
- Re-register users after changing model or embedding versions.
- Recheck that the correct classroom and user ID are used.

### Frontend API calls fail
- Set `VITE_API_URL=/api` or the deployed backend origin.
- Confirm CORS includes the frontend origin.
- Rebuild the frontend after changing Vite environment variables.

### Container health checks fail
- Inspect backend and web logs.
- Verify `/health/` returns successfully from inside the backend container.
- Confirm the backend has completed migrations and DeepFace initialization.

---

## Security Notes

- Rotate the JWT `SECRET_KEY` and database/storage credentials if they are exposed.
- Keep Supabase service-role credentials server-only.
- Restrict production CORS origins to known frontend origins.
- Protect public deployment endpoints where appropriate.
- Use HTTPS for browser camera access and production API traffic.
- Back up databases and face image storage before bulk deletion or migration.
- Review dependency and Trivy findings from the Security workflow.

---

## Contributing

1. Create a branch from `main`:

   ```bash
   git checkout -b feature/your-change
   ```

2. Make and test the smallest complete change:

   ```bash
   make check
   ```

3. Run Docker verification for container or infrastructure changes:

   ```bash
   ./scripts/docker.sh
   ```

4. Commit the change and open a pull request against `main`.

Use the existing backend and frontend patterns, keep API changes synchronized with the React client, and add focused tests for changed behavior.

---

## License

This project is licensed under the MIT License.
