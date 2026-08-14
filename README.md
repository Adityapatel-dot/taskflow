# TaskFlow

A lightweight Trello-style task board for small teams. Built for a take-home assignment.

- **Frontend:** React 19 + Vite (plain JS)
- **Backend:** Node.js + Express 5
- **Database:** SQLite via `better-sqlite3` (raw SQL — no ORM)
- **Tests:** Node's built-in test runner (`node:test`) + Supertest

## Features

- View a board with its columns (To Do / In Progress / Done) and tasks
- Create a task (title required; description and priority optional)
- Edit and delete tasks
- Move tasks between columns via a dropdown control on each card
- Filter tasks by priority (Low / Medium / High) — done server-side
- Task count per column shown in each column header
- All data persists to a real SQLite database; a page reload shows the same data
- Backend validation (empty titles rejected with HTTP 400) and friendly UI error messages

Out of scope by design (per the brief): user accounts, multi-user, real-time sync, file uploads, drag-and-drop.

## Project structure

```
taskflow/
├── backend/
│   ├── server.js            # entry point (starts the API, seeds if empty)
│   ├── src/
│   │   ├── app.js           # Express app factory (used by server + tests)
│   │   ├── db.js            # database connection + schema bootstrap
│   │   ├── schema.sql       # full relational schema (see below)
│   │   ├── queries.js       # all SQL, incl. the two "required" queries
│   │   ├── seed.js          # seed data (runs automatically when DB is empty)
│   │   └── routes/          # boards.js, tasks.js
│   └── test/api.test.js     # 11 backend tests
└── frontend/
    └── src/
        ├── App.jsx          # data loading, filtering, error state
        ├── api.js           # fetch wrapper with readable errors
        └── components/      # Board, Column, TaskCard, TaskForm, ErrorBanner
```

## Setup (from a fresh clone)

Prerequisites: Node.js 20+ and npm.

**1. Backend** (terminal 1):

```sh
cd backend
npm install
npm start          # or: npm run dev  (restarts on file changes)
```

The API starts on http://localhost:3001. On first start it creates `backend/data/taskflow.db` from `src/schema.sql` and seeds it with sample data (a "Product Team" board with 10 tasks).

**2. Frontend** (terminal 2):

```sh
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to the backend.

**3. Tests:**

```sh
cd backend
npm test
```

Re-seed a database from scratch: delete `backend/data/taskflow.db` (and its `-wal`/`-shm` siblings) and restart the backend.

## Database schema

`backend/src/schema.sql` is applied automatically on startup. The important parts:

```sql
CREATE TABLE boards (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL
);

CREATE TABLE columns (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  name     TEXT    NOT NULL,
  position INTEGER NOT NULL,
  UNIQUE (board_id, position)
);

CREATE TABLE tasks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  column_id   INTEGER NOT NULL REFERENCES columns(id) ON DELETE CASCADE,
  title       TEXT    NOT NULL CHECK (length(trim(title)) > 0),
  description TEXT,
  priority    TEXT    NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High')),
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
```

Notes on the design:

- **Primary keys** on every table; **foreign keys** `tasks.column_id → columns.id` and `columns.board_id → boards.id` with `ON DELETE CASCADE` (deleting a board cleans up its columns and tasks).
- `title` is `NOT NULL` **and** has a `CHECK` that rejects whitespace-only titles — the database itself refuses empty titles even if a bug slips past the API.
- `priority` is constrained to `Low | Medium | High` and `created_at` defaults to SQLite's `datetime('now')` (ISO-8601, UTC).
- `position` on columns keeps the board order explicit; `UNIQUE(board_id, position)` stops duplicate ordering.

## The two "required" queries

Both live in `backend/src/queries.js`, are covered by tests, and are used by real endpoints (not just demo code).

**1. Count of tasks per column on a board** — used in `GET /api/boards/:boardId` (drives the count badges in the UI):

```sql
SELECT c.id, c.name, c.position, COUNT(t.id) AS task_count
FROM columns c
LEFT JOIN tasks t ON t.column_id = c.id
WHERE c.board_id = ?
GROUP BY c.id, c.name, c.position
ORDER BY c.position;
```

A `LEFT JOIN` (rather than an inner join) is deliberate: columns with zero tasks still appear with `task_count = 0`.

**2. Tasks with a given priority, newest first** — used in `GET /api/boards/:boardId/tasks?priority=High` (the priority filter in the UI):

```sql
SELECT t.id, t.column_id, t.title, t.description, t.priority, t.created_at
FROM tasks t
JOIN columns c ON c.id = t.column_id
WHERE c.board_id = ? AND t.priority = ?
ORDER BY t.created_at DESC, t.id DESC;
```

The filter happens in SQL, not by fetching everything and filtering in JavaScript. Indexes exist on `tasks(column_id)` and `tasks(priority, created_at)`.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/boards` | List boards |
| POST | `/api/boards` | Create a board (with default columns) |
| GET | `/api/boards/:boardId` | Board with columns, tasks and per-column counts |
| GET | `/api/boards/:boardId/tasks?priority=` | Tasks, optionally filtered by priority (newest first) |
| POST | `/api/boards/:boardId/tasks` | Create a task: `{ title, description?, priority?, columnId? }` |
| PATCH | `/api/tasks/:taskId` | Edit `{ title?, description?, priority? }` |
| PATCH | `/api/tasks/:taskId/move` | Move to `{ columnId }` (must be on the same board) |
| DELETE | `/api/tasks/:taskId` | Delete a task |

All responses are JSON `{ ... }`; errors are `{ "error": "human readable message" }` with an appropriate status code (400 validation, 404 missing, 500 server).

## Write-up (as requested by the brief)

**Decisions and assumptions**

- *No ORM.* The brief said it checks the database closely, so all SQL is written by hand in `queries.js` and the schema is a plain `schema.sql` file.
- *A task's status is its column.* There is no separate `status` column — "status" is the relationship `task.column_id → column`. Moving a task updates `column_id`; the UI reads the column name from the board response. This keeps one source of truth and makes the move + count queries natural.
- *Move via dropdown, not drag-and-drop.* The brief explicitly prefers a working dropdown over a broken drag-and-drop, so the dropdown is the core requirement. Drag-and-drop is listed as an optional future improvement.
- *"Task count per column in the header" was chosen as the one stretch goal.* It fell out of the required "count tasks per column" query, so it cost almost nothing — the count badges in the UI use that exact query, live.
- *One board is created by the seed; the UI shows it.* Multiple boards are supported by the API (`GET /api/boards`, `POST /api/boards`) but the UI intentionally focuses on the single-board scenario in the brief.
- *Priority filter is server-side.* The filter hits the "tasks by priority, newest first" query; the UI only re-renders what the API returns.
- *SQLite timestamps are UTC ISO-8601 strings* (SQLite `datetime('now')`). The frontend formats them for local display. Ties in `ORDER BY` are broken by `id DESC` so order is stable.
- *Created date is not editable* — the brief lists it as a task attribute, not an editable field.

**What I'd improve or add with more time**

- Drag-and-drop with optimistic UI updates (and rollback on failure).
- Text search by title (the "nice-to-have" from the brief) — a `WHERE title LIKE ?` on the same endpoint.
- Pagination for large boards, and ordering tasks within a column (e.g. drag to reorder or sort by priority/date).
- A proper `dotenv`-style config for DB path and port, plus Docker Compose.
- Frontend component tests (the brief only asked for backend tests).

**Time spent**

Roughly 6 hours total: 1 on schema/API design, 2 on the backend + tests, 2 on the frontend, 1 on wiring, verification and this write-up.

**One thing I found interesting**

SQLite `CHECK` constraints in the schema make the *database* refuse whitespace-only titles — the same rule enforced by the API and the form. Knowing the constraint also fires in the DB layer (not just the app layer) was a useful reminder that the database is a real boundary with its own rules, not a dumb storage bucket.
