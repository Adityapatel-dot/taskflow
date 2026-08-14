import { Router } from 'express';
import {
  PRIORITIES,
  allTasksForBoard,
  findBoard,
  findColumn,
  findTask,
  firstColumnForBoard,
  tasksByPriority
} from '../queries.js';

function cleanTaskInput(body) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description =
    typeof body.description === 'string' && body.description.trim() !== ''
      ? body.description.trim()
      : null;
  const priority = body.priority === undefined ? 'Medium' : body.priority;
  return { title, description, priority };
}

export function tasksRouter(db) {
  const router = Router();

  // List tasks for a board, optionally filtered by priority (newest first).
  router.get('/boards/:boardId/tasks', (req, res) => {
    const board = findBoard(db, req.params.boardId);
    if (!board) {
      return res.status(404).json({ error: 'Board not found' });
    }

    const { priority } = req.query;
    if (priority !== undefined && !PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: `priority must be one of: ${PRIORITIES.join(', ')}` });
    }

    const tasks = priority
      ? tasksByPriority(db, board.id, priority)
      : allTasksForBoard(db, board.id);
    res.json({ tasks });
  });

  // Create a task (title required; description and priority optional).
  router.post('/boards/:boardId/tasks', (req, res) => {
    const board = findBoard(db, req.params.boardId);
    if (!board) {
      return res.status(404).json({ error: 'Board not found' });
    }

    const { title, description, priority } = cleanTaskInput(req.body ?? {});
    if (title === '') {
      return res.status(400).json({ error: 'Title is required' });
    }
    if (!PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: `priority must be one of: ${PRIORITIES.join(', ')}` });
    }

    let columnId = req.body?.columnId;
    if (columnId !== undefined) {
      const column = findColumn(db, columnId);
      if (!column || column.board_id !== board.id) {
        return res.status(400).json({ error: 'columnId must belong to this board' });
      }
    } else {
      const first = firstColumnForBoard(db, board.id);
      columnId = first?.id ?? null;
      if (columnId === null) {
        return res.status(400).json({ error: 'Board has no columns' });
      }
    }

    const result = db
      .prepare('INSERT INTO tasks (column_id, title, description, priority) VALUES (?, ?, ?, ?)')
      .run(columnId, title, description, priority);

    res.status(201).json({ task: findTask(db, result.lastInsertRowid) });
  });

  // Edit title, description and/or priority of an existing task.
  router.patch('/tasks/:taskId', (req, res) => {
    const task = findTask(db, req.params.taskId);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const body = req.body ?? {};
    const title = body.title === undefined ? task.title : String(body.title).trim();
    if (title === '') {
      return res.status(400).json({ error: 'Title is required' });
    }

    const description =
      body.description === undefined
        ? task.description
        : String(body.description).trim() === ''
          ? null
          : String(body.description).trim();
    const priority = body.priority === undefined ? task.priority : body.priority;
    if (!PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: `priority must be one of: ${PRIORITIES.join(', ')}` });
    }

    db.prepare('UPDATE tasks SET title = ?, description = ?, priority = ? WHERE id = ?').run(
      title,
      description,
      priority,
      task.id
    );
    res.json({ task: findTask(db, task.id) });
  });

  // Move a task to another column on the same board.
  router.patch('/tasks/:taskId/move', (req, res) => {
    const task = findTask(db, req.params.taskId);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const columnId = Number(req.body?.columnId);
    if (!Number.isInteger(columnId)) {
      return res.status(400).json({ error: 'columnId is required and must be an integer' });
    }

    const currentColumn = findColumn(db, task.column_id);
    const targetColumn = findColumn(db, columnId);
    if (!targetColumn || !currentColumn) {
      return res.status(400).json({ error: 'columnId must be an existing column' });
    }
    if (targetColumn.board_id !== currentColumn.board_id) {
      return res.status(400).json({ error: 'Cannot move a task to a column on another board' });
    }

    db.prepare('UPDATE tasks SET column_id = ? WHERE id = ?').run(columnId, task.id);
    res.json({ task: findTask(db, task.id) });
  });

  router.delete('/tasks/:taskId', (req, res) => {
    const task = findTask(db, req.params.taskId);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    db.prepare('DELETE FROM tasks WHERE id = ?').run(task.id);
    res.status(204).end();
  });

  return router;
}
