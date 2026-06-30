import express from 'express';
import cors from 'cors';
import { initDb } from './db.js';
import filesRouter from './routes/files.js';
import uploadRouter from './routes/upload.js';
import downloadRouter from './routes/download.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize database
initDb();

// Routes
app.use('/api/files', filesRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/download', downloadRouter);

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
