require('dotenv').config();
const express = require('express');
const examRoutes = require('./routes/examRoutes');
const errorHandler = require('./middlewares/errorHandler');
const db = require('./config/db');

const app = express();
app.use(express.json());

app.get('/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.status(200).json({ status: 'ok', service: 'exam-service' });
  } catch (err) {
    res.status(503).json({ status: 'error', service: 'exam-service', db: 'disconnected' });
  }
});

app.use('/api/exams', examRoutes);

app.use(errorHandler);

let server;

const startServer = async () => {
  await db.runMigrations();

  const PORT = process.env.APP_PORT || 8085;
  server = app.listen(PORT, () => {
    console.log(`ExamService listening on port ${PORT}`);
  });

  // Graceful shutdown
  const shutdown = () => {
    console.log('Received kill signal, shutting down gracefully');
    server.close(async () => {
      console.log('Closed out remaining connections');
      try {
        await db.pool.end();
        console.log('Database pool closed');
        process.exit(0);
      } catch (err) {
        console.error('Error closing database pool', err);
        process.exit(1);
      }
    });

    setTimeout(() => {
      console.error('Could not close connections in time, forcefully shutting down');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

module.exports = { app, get server() { return server; } };
