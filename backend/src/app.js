import express from 'express';
import { boardsRouter } from './routes/boards.js';
import { tasksRouter } from './routes/tasks.js';

export function createApp(db) {
  const app = express();
  app.use(express.json());

  app.use('/api', boardsRouter(db));
  app.use('/api', tasksRouter(db));

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Request body must be valid JSON' });
    }
    if (err.status === 413) {
      return res.status(413).json({ error: 'Request body too large' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server' });
  });

  return app;
}
