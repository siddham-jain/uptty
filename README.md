# Uptime Monitor

A small full-stack uptime monitor. Register URLs, get them pinged on a schedule, and watch
up/down state and response times on a live dashboard.

![Dashboard showing four monitors in up, degraded and down states](docs/screenshots/dashboard.png)

- `**/backend**` — FastAPI + SQLAlchemy (async), APScheduler for the ping loop, Postgres for storage
- `**/frontend**` — React + TypeScript + Vite + Tailwind, served by nginx
- `**docker-compose.yml**` — the whole thing, one command

```
browser ──► frontend (nginx :3000) ──/api──► backend (uvicorn :8000) ──► postgres :5432
                                                  │
                                                  └── every 60s: ping every registered URL
                                                      concurrently, write one row per check
```

The frontend is served from the same origin as the API (nginx proxies `/api` to the backend), so
there is no CORS configuration anywhere.

---

## Setup, Build &amp; Run

```bash
git clone https://github.com/siddham-jain/uptty && cd uptty && docker compose up --build
```

Then open [**http://localhost:3000**](http://localhost:3000). The API is also directly reachable on
[http://localhost:8000](http://localhost:8000) (interactive docs at [http://localhost:8000/docs](http://localhost:8000/docs)).

The first boot seeds two monitors — one healthy, one unreachable — so the dashboard demonstrates
both states within a few seconds without any manual setup. Set `SEED_DEFAULT_MONITORS=false` to
start empty.

---

## Verifying up/down detection

Everything below is visible on the dashboard within a second or two — new monitors are checked
**immediately** on creation rather than waiting for the next 60s sweep.

**1. Out of the box** — after building, the dashboard already shows:


| Monitor                                     | Expected                                                              |
| ------------------------------------------- | --------------------------------------------------------------------- |
| `https://example.com/`                      | **Up**, HTTP 200, with a response time                                |
| `https://this-host-does-not-exist.invalid/` | **Down**, "Connection failed (host unreachable or DNS lookup failed)" |


**2. Add a working URL.** Paste `https://www.google.com` into the input at the top and press
**Add monitor**. A card appears immediately in the **Up** state with a live response time.

**3. Add a broken URL.** Add `https://not-a-real-domain-xyz.invalid` — it appears immediately as
**Down**. DNS never resolves, so there is no status code, just the failure reason.

**4. Reachable but unhealthy.** Add `https://example.com/does-not-exist` — it appears as **Down**
with `HTTP 404`. This is a different failure mode from step 3: the host answered, but not with a
healthy status. Anything `>= 400` counts as down.

**5. Force a check.** Click **Check now** on any card. A new bar is appended to that card's status
strip right away, and the "checked …" caption resets.

**6. Inspect the history.** Click a card. A panel opens with 24h uptime, a response-time chart over
the last 50 checks, and a table of every recent check with its status code, latency and error.

![Detail panel with 24h uptime, response-time chart and the recent check table](docs/screenshots/detail.png)

**7. Confirm the UI reflects real API state.**

```bash
curl -s localhost:3000/api/monitors | jq '.[] | {name, up: .latest_check.is_up, code: .latest_check.status_code, ms: .latest_check.response_time_ms}'
```

**8. Run the backend test suite.**

```bash
docker compose exec backend pytest
```

14 tests covering the up/down decision (200, 5xx, redirects, DNS failure, timeout) and the API
(immediate check on create, duplicate rejection, URL validation, 24h uptime maths, cascade delete).

To watch it run faster than once a minute:

```bash
CHECK_INTERVAL_SECONDS=10 docker compose up --build
```

---

## API

Everything is under `/api`. No auth as this is a local MVP.


| Method   | Path                                 | Notes                                                                                          |
| -------- | ------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `GET`    | `/api/health`                        | liveness + the configured check interval                                                       |
| `GET`    | `/api/monitors`                      | every monitor with its latest check, 24h uptime %, 24h average latency, and the last 30 checks |
| `POST`   | `/api/monitors`                      | `{"url": "...", "name": "optional"}` — validates the URL and checks it immediately             |
| `POST`   | `/api/monitors/{id}/check`           | run a check right now                                                                          |
| `GET`    | `/api/monitors/{id}/checks?limit=50` | check history, newest first                                                                    |
| `DELETE` | `/api/monitors/{id}`                 | removes the monitor and its checks                                                             |


Errors: `409` on a duplicate URL, `422` on an invalid URL, `404` on an unknown monitor.

```bash
curl -X POST localhost:3000/api/monitors \
  -H 'Content-Type: application/json' \
  -d '{"url": "https://example.com", "name": "Example"}'
```

## Configuration

Copy `.env.example` to `.env` to override any of these:


| Variable                  | Default | Meaning                                              |
| ------------------------- | ------- | ---------------------------------------------------- |
| `CHECK_INTERVAL_SECONDS`  | `60`    | how often every monitor is pinged                    |
| `REQUEST_TIMEOUT_SECONDS` | `10`    | per-request timeout; exceeding it counts as down     |
| `SEED_DEFAULT_MONITORS`   | `true`  | seed one healthy + one unreachable URL on first boot |
| `CHECK_CONCURRENCY`       | `10`    | max simultaneous outbound pings per sweep            |


## Running without Docker

```bash
# backend
cd backend && pip install -r requirements.txt
DATABASE_URL=sqlite+aiosqlite:///./uptime.db uvicorn app.main:app --reload

# frontend (proxies /api to localhost:8000)
cd frontend && npm install && npm run dev
```

---

## How it works

**Checking.** A single APScheduler job in the FastAPI process wakes every `CHECK_INTERVAL_SECONDS`
and pings every registered URL concurrently through one shared `httpx` client, bounded by a
semaphore. Redirects are followed; the final status code decides the verdict. A check never raises
— a DNS failure or a timeout is recorded as a `down` row with a human-readable reason, which is
exactly what makes an invalid URL render as **Down** instead of breaking the sweep.

**Storage.** Two tables: `monitors` and `checks` (one row per ping, indexed on
`(monitor_id, checked_at)`). Deleting a monitor cascades to its checks.

**Reading.** The list endpoint builds every card from three fixed queries which monitors, a window  
function for the last 30 checks per monitor, and one grouped aggregate for 24h uptime and average  
latency — rather than N+1 queries per monitor.

**Live UI.** TanStack Query polls `/api/monitors` every 10 seconds and refetches on window focus.
Polling is the honest MVP answer at this scale; SSE or WebSockets would be the upgrade if the
dashboard ever needed sub-second freshness.

**Design.** one coherent palette rather than two half-tuned ones, and the
native idiom for a monitoring console. Status is the only saturated colour in the UI, and it never
carries meaning alone: every state is also a text label, and the status strip encodes state as bar
height as well as colour so it stays readable with colour-vision deficiency.

### Deliberate simplifications

These are MVP choices, not oversights:

- **No migrations.** Tables are created on startup with `create_all`. Two tables do not justify
Alembic yet; adding it is the first thing to do once the schema needs to change in place.
- **One uvicorn worker.** The scheduler lives in the API process, so extra workers would duplicate
every scheduled check. See the deployment note below for how that splits apart.
- **No auth, no alerting, no per-monitor intervals.** Out of scope for the brief.
- **No frontend tests.** The backend carries the test suite; the UI is verified by the steps above.

---

## Deployment sketch

Target: AWS, single region or multi region as per the requirement, managed everything.


| Piece                 | Service                                                                                        |
| --------------------- | ---------------------------------------------------------------------------------------------- |
| Frontend static build | S3 + CloudFront (the `/api/*` behaviour forwards to the ALB, preserving the same-origin setup) |
| Backend API           | ECR image → ECS Fargate service behind an ALB, 2+ tasks across AZs                             |
| Scheduler             | **its own** Fargate service, `desired_count = 1`                                               |
| Database              | RDS Postgres (`db.t4g.micro`), private subnets, automated backups                              |
| Config &amp; secrets  | SSM Parameter Store, injected as task secrets                                                  |
| Logs &amp; metrics    | CloudWatch Logs + an alarm on the sweep-failure log pattern                                    |


The one architectural change from local: **split the scheduler out of the API.** Locally they share
a process because that is the simplest thing that works. In the cloud the API tier needs to scale
horizontally, and every extra replica would duplicate every check. So the same image runs as a
second service with a scheduler-only entrypoint pinned to one task (or, if checks stay cheap,
EventBridge Scheduler → a `run-checks` Lambda on a 1-minute rule, and no always-on scheduler at
all).

Beyond MVP: the `checks` table is append-only and grows at `monitors × 1440/day`, so it wants a
retention job (or partitioning by month) before it gets interesting.

Illustrative Terraform,  not a production module:

```hcl
resource "aws_ecs_cluster" "uptime" {
  name = "uptime-monitor"
}

resource "aws_db_instance" "postgres" {
  identifier           = "uptime-monitor"
  engine               = "postgres"
  engine_version       = "16"
  instance_class       = "db.t4g.micro"
  allocated_storage    = 20
  db_name              = "uptime"
  username             = "uptime"
  password             = var.db_password
  db_subnet_group_name = aws_db_subnet_group.private.name
  skip_final_snapshot  = true
}

resource "aws_ecs_task_definition" "api" {
  family                   = "uptime-api"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 256
  memory                   = 512
  execution_role_arn       = aws_iam_role.task_execution.arn

  container_definitions = jsonencode([{
    name      = "api"
    image     = "${aws_ecr_repository.backend.repository_url}:latest"
    portMappings = [{ containerPort = 8000 }]
    environment  = [{ name = "DATABASE_URL", value = local.database_url }]
  }])
}

resource "aws_ecs_service" "api" {
  name            = "uptime-api"
  cluster         = aws_ecs_cluster.uptime.id
  task_definition = aws_ecs_task_definition.api.arn
  desired_count   = 2
  launch_type     = "FARGATE"

  load_balancer {
    target_group_arn = aws_lb_target_group.api.arn
    container_name   = "api"
    container_port   = 8000
  }
}

# same image, scheduler entrypoint, exactly one task so checks are never duplicated
resource "aws_ecs_service" "scheduler" {
  name            = "uptime-scheduler"
  cluster         = aws_ecs_cluster.uptime.id
  task_definition = aws_ecs_task_definition.scheduler.arn
  desired_count   = 1
  launch_type     = "FARGATE"
}
```

