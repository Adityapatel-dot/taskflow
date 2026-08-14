export const PRIORITIES = ['Low', 'Medium', 'High'];

export function findBoard(db, boardId) {
  return db.prepare('SELECT id, name FROM boards WHERE id = ?').get(boardId);
}

export function findColumn(db, columnId) {
  return db.prepare('SELECT id, board_id, name FROM columns WHERE id = ?').get(columnId);
}

export function findTask(db, taskId) {
  return db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
}

export function firstColumnForBoard(db, boardId) {
  return db
    .prepare('SELECT id FROM columns WHERE board_id = ? ORDER BY position LIMIT 1')
    .get(boardId);
}

export function allTasksForBoard(db, boardId) {
  return db
    .prepare(
      `SELECT t.id, t.column_id, t.title, t.description, t.priority, t.created_at
       FROM tasks t
       JOIN columns c ON c.id = t.column_id
       WHERE c.board_id = ?
       ORDER BY t.created_at DESC, t.id DESC`
    )
    .all(boardId);
}

// Required query 1: count of tasks per column for a board.
export function tasksPerColumn(db, boardId) {
  return db
    .prepare(
      `SELECT c.id, c.name, c.position, COUNT(t.id) AS task_count
       FROM columns c
       LEFT JOIN tasks t ON t.column_id = c.id
       WHERE c.board_id = ?
       GROUP BY c.id, c.name, c.position
       ORDER BY c.position`
    )
    .all(boardId);
}

// Required query 2: tasks with a given priority, newest first.
export function tasksByPriority(db, boardId, priority) {
  return db
    .prepare(
      `SELECT t.id, t.column_id, t.title, t.description, t.priority, t.created_at
       FROM tasks t
       JOIN columns c ON c.id = t.column_id
       WHERE c.board_id = ? AND t.priority = ?
       ORDER BY t.created_at DESC, t.id DESC`
    )
    .all(boardId, priority);
}
