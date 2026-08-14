import { openDefaultDb } from './db.js';

export function seedIfEmpty(db) {
  const boardCount = db.prepare('SELECT COUNT(*) AS n FROM boards').get().n;
  if (boardCount > 0) return false;

  const insertBoard = db.prepare('INSERT INTO boards (name) VALUES (?)');
  const insertColumn = db.prepare(
    'INSERT INTO columns (board_id, name, position) VALUES (?, ?, ?)'
  );
  const insertTask = db.prepare(
    'INSERT INTO tasks (column_id, title, description, priority, created_at) VALUES (?, ?, ?, ?, ?)'
  );

  const seed = db.transaction(() => {
    const board = insertBoard.run('Product Team');
    const boardId = board.lastInsertRowid;

    const toDo = insertColumn.run(boardId, 'To Do', 0).lastInsertRowid;
    const inProgress = insertColumn.run(boardId, 'In Progress', 1).lastInsertRowid;
    const done = insertColumn.run(boardId, 'Done', 2).lastInsertRowid;

    const task = (columnId, title, description, priority, created_at) =>
      insertTask.run(columnId, title, description, priority, created_at);

    task(toDo, 'Write onboarding docs', 'Step-by-step guide for new team members.', 'Low', '2026-08-10 09:00:00');
    task(toDo, 'Upgrade project dependencies', 'Bump outdated packages to current major versions.', 'Medium', '2026-08-12 14:30:00');
    task(toDo, 'Investigate slow dashboard reports', 'Profile the top 5 slowest queries and document findings.', 'High', '2026-08-13 16:45:00');
    task(toDo, 'Draft Q3 OKRs', null, 'Medium', '2026-08-11 11:15:00');
    task(inProgress, 'Refactor API error handling', 'Centralize error responses so the frontend gets consistent shapes.', 'High', '2026-08-09 10:20:00');
    task(inProgress, 'Add rate limiting to public endpoints', null, 'Medium', '2026-08-08 13:10:00');
    task(inProgress, 'Fix pagination on search results', 'Cursor pagination gets stuck on the last page.', 'Low', '2026-08-14 08:00:00');
    task(done, 'Set up CI pipeline', 'Runs lint, tests and build on every pull request.', 'High', '2026-08-01 09:00:00');
    task(done, 'Migrate database to WAL mode', null, 'Low', '2026-08-03 15:30:00');
    task(done, 'Ship dark mode toggle', 'Toggled from the settings menu, persists in localStorage.', 'Medium', '2026-08-05 17:00:00');
  });

  seed();
  return true;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/'))) {
  const db = openDefaultDb();
  const seeded = seedIfEmpty(db);
  const stats = db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM boards) AS boards,
              (SELECT COUNT(*) FROM columns) AS columns,
              (SELECT COUNT(*) FROM tasks) AS tasks`
    )
    .get();
  console.log(seeded ? 'Seeded database with sample data.' : 'Database already had data; skipped seeding.');
  console.log(`boards=${stats.boards} columns=${stats.columns} tasks=${stats.tasks}`);
  db.close();
}
