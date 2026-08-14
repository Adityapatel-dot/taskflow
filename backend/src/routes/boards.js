import { Router } from 'express';
import { allTasksForBoard, findBoard, tasksPerColumn } from '../queries.js';

export function boardsRouter(db) {
  const router = Router();

  router.get('/boards', (req, res) => {
    const boards = db.prepare('SELECT id, name FROM boards ORDER BY id').all();
    res.json({ boards });
  });

  router.post('/boards', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (name === '') {
      return res.status(400).json({ error: 'Board name is required' });
    }

    const create = db.transaction(() => {
      const result = db.prepare('INSERT INTO boards (name) VALUES (?)').run(name);
      const boardId = result.lastInsertRowid;
      const positions = ['To Do', 'In Progress', 'Done'];
      const insertColumn = db.prepare(
        'INSERT INTO columns (board_id, name, position) VALUES (?, ?, ?)'
      );
      for (const [i, columnName] of positions.entries()) {
        insertColumn.run(boardId, columnName, i);
      }
      return findBoard(db, boardId);
    });

    res.status(201).json({ board: create() });
  });

  router.get('/boards/:boardId', (req, res) => {
    const board = findBoard(db, req.params.boardId);
    if (!board) {
      return res.status(404).json({ error: 'Board not found' });
    }

    const columns = tasksPerColumn(db, board.id);
    const tasks = allTasksForBoard(db, board.id);

    const tasksByColumn = new Map();
    for (const task of tasks) {
      const list = tasksByColumn.get(task.column_id) ?? [];
      list.push(task);
      tasksByColumn.set(task.column_id, list);
    }

    res.json({
      board: {
        ...board,
        columns: columns.map((column) => ({
          ...column,
          tasks: tasksByColumn.get(column.id) ?? []
        }))
      }
    });
  });

  return router;
}
