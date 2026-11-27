import express from 'express';
import cors from 'cors';
import { corsOptions } from './config/cors.js';
import apiRoutes from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

// Enable CORS for approved frontend origins
app.use(cors(corsOptions));

// JSON Request Parsing with rawBody capture for secure webhook signature verification
app.use(express.json({
  limit: '15mb',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  },
}));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// API Root Router
app.use('/api', apiRoutes);

// Root fallback route
app.get('/', (req, res) => {
  res.json({
    message: 'Hospital Management System Backend API is active.',
    healthCheck: '/api/health',
  });
});

// Centralized Error Handler
app.use(errorHandler);

export default app;

