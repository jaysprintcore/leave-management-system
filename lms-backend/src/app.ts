import cors from 'cors';
import express, { Application, Request, Response } from 'express';
import helmet from 'helmet';
import { resolve } from 'path';
import { unifiedResponse } from 'uni-response';

import { env } from './common/config/env-config';
import { apiErrorHandler, unmatchedRoutes } from './common/middleware/api-error.middleware';
import { pinoLogger } from './common/middleware/pino-logger';
import { rateLimiter } from './common/middleware/security.middleware';
import holidayRoutes from './services/holiday/routes/holiday.routes';
import leaveRoutes from './services/leave/routes/leave.routes';
import userRoutes from './services/user/routes/user.routes';

const app: Application = express();
// Behind Vercel's proxy: trust the first hop so rate limiting sees the real client IP.
app.set('trust proxy', 1);

const allowedURLs = env.WHITE_LIST_URLS || [];

// Request logging (attaches `req.log`) — runs first so it covers every request,
// including ones that fail during body parsing below.
app.use(pinoLogger);

// Apply security headers and CORS before rate limiting so preflight responses
// and rate-limit errors include the appropriate CORS headers.
app.use(helmet());
app.use(cors({ origin: allowedURLs }));
app.use(rateLimiter);

// Global middleware
app.use(express.json());

app.use(
  '/uploads',
  express.static(resolve(env.UPLOAD_DIR), {
    dotfiles: 'deny',
    index: false,
    redirect: false,
    setHeaders: res => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  }),
);

app.get('/', (req: Request, res: Response): void => {
  res.json(unifiedResponse(true, 'ok'));
  return;
});

app.get('/heartbeat', (req: Request, res: Response): void => {
  req.log.info('Heartbeat ok');
  res.send('ok');
  return;
});

// API Routes
app.use('/v1/users', userRoutes);
app.use('/v1/leaves', leaveRoutes);
app.use('/v1', holidayRoutes);

// Error Handling Middleware (Optional)
// For prisma error and other error
app.use(apiErrorHandler);

// Middleware for handling unmatched routes
app.use(unmatchedRoutes);

export default app;
