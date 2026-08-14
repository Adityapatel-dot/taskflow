import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createDb } from '../src/db.js';
import { seedIfEmpty } from '../src/seed.js';
import { tasksByPriority, tasksPerColumn } from '../src/queries.js';

const db = createDb(':memory:');
seedIfEmpty(db);
const app = createApp(db);

after(() => db.close());

describe('validation', () => {
  it('rejects creating a task with an empty title', async () => {
    const boards = (await request(app).get('/api/boards')).body.boards;
    const countBefore = db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n;

    for (const payload of [{}, { title: '' }, { title: '   ' }]) {
      const res = await request(app)
        .post(`/api/boards/${boards[0].id}/tasks`)
        .send(payload);
      assert.equal(res.status, 400);
      assert.match(res.body.error, /title/i);
    }

    const countAfter = db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n;
    assert.equal(countAfter, countBefore, 'no rows should be inserted');
  });

  it('rejects editing a task to an empty title', async () => {
    const tasks = (await request(app).get('/api/boards/1/tasks')).body.tasks;
    const res = await request(app)
      .patch(`/api/tasks/${tasks[0].id}`)
      .send({ title: '' });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /title/i);
  });

  it('rejects an unknown priority', async () => {
    const res = await request(app)
      .post('/api/boards/1/tasks')
      .send({ title: 'A task', priority: 'Urgent' });
    assert.equal(res.status, 400);
  });
});

describe('task lifecycle', () => {
  it('creates a task with defaults in the first column', async () => {
    const board = (await request(app).get('/api/boards/1')).body.board;
    const res = await request(app)
      .post('/api/boards/1/tasks')
      .send({ title: 'My new task' });

    assert.equal(res.status, 201);
    assert.equal(res.body.task.title, 'My new task');
    assert.equal(res.body.task.priority, 'Medium');
    assert.equal(res.body.task.description, null);
    assert.equal(res.body.task.column_id, board.columns[0].id);
    assert.ok(res.body.task.created_at, 'created date should be set');
  });

  it('edits title, description and priority', async () => {
    const created = await request(app)
      .post('/api/boards/1/tasks')
      .send({ title: 'Before edit' });

    const res = await request(app)
      .patch(`/api/tasks/${created.body.task.id}`)
      .send({ title: 'After edit', description: 'Edited', priority: 'High' });

    assert.equal(res.status, 200);
    assert.deepEqual(
      { title: res.body.task.title, description: res.body.task.description, priority: res.body.task.priority },
      { title: 'After edit', description: 'Edited', priority: 'High' }
    );
  });

  it('deletes a task', async () => {
    const created = await request(app)
      .post('/api/boards/1/tasks')
      .send({ title: 'To be deleted' });

    const res = await request(app).delete(`/api/tasks/${created.body.task.id}`);
    assert.equal(res.status, 204);

    const getRes = await request(app).get('/api/boards/1/tasks');
    assert.ok(!getRes.body.tasks.some((t) => t.id === created.body.task.id));
  });
});

describe('moving tasks', () => {
  it('updates the column of a task when moved', async () => {
    const board = (await request(app).get('/api/boards/1')).body.board;
    const source = board.columns[0];
    const task = source.tasks[0];

    const res = await request(app)
      .patch(`/api/tasks/${task.id}/move`)
      .send({ columnId: board.columns[1].id });

    assert.equal(res.status, 200);
    assert.equal(res.body.task.column_id, board.columns[1].id);
    assert.equal(res.body.task.status, undefined, 'status is derived from the column');
  });

  it('rejects moving a task to a column on another board', async () => {
    const otherBoardRes = await request(app).post('/api/boards').send({ name: 'Other' });
    const otherBoard = otherBoardRes.body.board;
    const otherColumn = (await request(app).get(`/api/boards/${otherBoard.id}`)).body.board.columns[0];

    const firstTask = (await request(app).get('/api/boards/1/tasks')).body.tasks[0];

    const res = await request(app)
      .patch(`/api/tasks/${firstTask.id}/move`)
      .send({ columnId: otherColumn.id });

    assert.equal(res.status, 400);
    assert.match(res.body.error, /another board/i);
  });

  it('rejects a move with a missing columnId', async () => {
    const firstTask = (await request(app).get('/api/boards/1/tasks')).body.tasks[0];
    const res = await request(app)
      .patch(`/api/tasks/${firstTask.id}/move`)
      .send({});
    assert.equal(res.status, 400);
  });
});

describe('database queries (required)', () => {
  it('counts tasks per column for a board', () => {
    const columnIds = db
      .prepare('SELECT id FROM columns WHERE board_id = 1')
      .all()
      .map((r) => r.id);
    const grouped = db
      .prepare(
        `SELECT t.column_id, COUNT(*) AS n
         FROM tasks t
         JOIN columns c ON c.id = t.column_id
         WHERE c.board_id = 1
         GROUP BY t.column_id`
      )
      .all();

    const counts = tasksPerColumn(db, 1);

    assert.deepEqual(
      counts.map((c) => c.id).sort((a, b) => a - b),
      [...columnIds].sort((a, b) => a - b),
      'every column appears, even empty ones'
    );

    const expected = Object.fromEntries(grouped.map((r) => [r.column_id, r.n]));
    for (const row of counts) {
      assert.equal(row.task_count, expected[row.id] ?? 0, `column "${row.name}" count`);
    }
  });

  it('returns tasks for a given priority, newest first', () => {
    const high = tasksByPriority(db, 1, 'High');

    assert.ok(high.length >= 2, 'seed data has several High tasks');
    for (const task of high) {
      assert.equal(task.priority, 'High');
      assert.equal(typeof task.created_at, 'string');
    }

    const times = high.map((t) => t.created_at);
    const sorted = [...times].sort().reverse();
    assert.deepEqual(times, sorted, 'results are ordered newest first');
  });
});

