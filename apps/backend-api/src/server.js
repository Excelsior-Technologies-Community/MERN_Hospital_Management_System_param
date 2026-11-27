import app from './app.js';
import { env } from './config/env.js';
import { checkDbConnection } from './database/connection.js';
import { startNotificationScheduler, stopNotificationScheduler } from './services/email/emailScheduler.js';

const PORT = env.PORT || 5000;

const server = app.listen(PORT, async () => {
  console.log('====================================================');
  console.log(`[HMS Backend API] Running on http://localhost:${PORT}`);
  console.log(`[HMS Backend API] Environment: ${env.NODE_ENV}`);
  console.log(`[HMS Backend API] Health Check: http://localhost:${PORT}/api/health`);
  console.log('====================================================');

  // Asynchronously test DB connectivity on startup
  const dbStatus = await checkDbConnection();
  if (dbStatus.status === 'connected') {
    console.log(`[MySQL 8.0] Connected successfully to database "${env.DB.NAME}" on ${env.DB.HOST}:${env.DB.PORT}`);
    // Start automated background email notification scheduler
    startNotificationScheduler();
  } else {
    console.warn(`[MySQL 8.0] Database connection notice: ${dbStatus.error || dbStatus.status}`);
    console.warn(`[MySQL 8.0] Check database credentials in apps/backend-api/.env`);
  }
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('[HMS Backend API] SIGTERM received. Shutting down gracefully...');
  stopNotificationScheduler();
  server.close(() => {
    console.log('[HMS Backend API] Process terminated.');
  });
});

process.on('SIGINT', () => {
  console.log('[HMS Backend API] SIGINT received. Shutting down gracefully...');
  stopNotificationScheduler();
  server.close(() => {
    console.log('[HMS Backend API] Process terminated.');
  });
});

