import { Router } from 'express';
import { checkDbConnection } from '../database/connection.js';
import { env } from '../config/env.js';

const router = Router();

router.get('/health', async (req, res) => {
  const dbStatus = await checkDbConnection();

  const responsePayload = {
    status: 'ok',
    service: 'Hospital Management System Backend API',
    environment: env.NODE_ENV,
    port: env.PORT,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: dbStatus,
  };

  // If DB is disconnected, still return 200 with clear degraded notice or 503 if strict
  // We return 200 with database status reported cleanly
  res.status(200).json(responsePayload);
});

export default router;

