import { createApp } from './src/app.js';
import { openDefaultDb } from './src/db.js';
import { seedIfEmpty } from './src/seed.js';

const PORT = Number(process.env.PORT ?? 3001);

const db = openDefaultDb();
seedIfEmpty(db);

const app = createApp(db);
app.listen(PORT, () => {
  console.log(`TaskFlow API listening on http://localhost:${PORT}`);
});
