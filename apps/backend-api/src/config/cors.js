import { FRONTEND_ORIGINS } from '@hms/shared-config/ports';

export const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);

    // Exact match in approved origins (localhost and 127.0.0.1)
    if (FRONTEND_ORIGINS.includes(origin)) {
      return callback(null, true);
    }

    // Allow frontend ports (3000-3004) from local network IP addresses (LAN, mobile devices, host IP)
    try {
      const parsed = new URL(origin);
      const isAllowedPort = ['3000', '3001', '3002', '3003', '3004'].includes(parsed.port);
      const isLocalHostOrIP =
        parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1' ||
        /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(parsed.hostname) ||
        /^192\.168\.\d{1,3}\.\d{1,3}$/.test(parsed.hostname) ||
        /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(parsed.hostname);

      if (isAllowedPort && isLocalHostOrIP) {
        return callback(null, true);
      }
    } catch {
      // ignore URL parse errors and fall through
    }

    return callback(new Error(`CORS origin not allowed: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Hospital-Id', 'x-razorpay-signature', 'x-razorpay-event-id'],
};

