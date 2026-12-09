import { createHash } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { unifiedResponse } from 'uni-response';

import { RATE_LIMIT } from '../constants/config.constants';
import { ERROR, PASSWORD_RESET_REQUEST_MESSAGE } from '../constants/messages';

// General limiter applied to all routes.
const rateLimiter = rateLimit({
  windowMs: RATE_LIMIT.GLOBAL_WINDOW_MS,
  max: RATE_LIMIT.GLOBAL_MAX,
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

// Tighter limiter for credential-stuffing/brute-force-prone auth routes (login/register).
const authRateLimiter = rateLimit({
  windowMs: RATE_LIMIT.AUTH_WINDOW_MS,
  max: RATE_LIMIT.AUTH_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: unifiedResponse(false, 'Too many attempts, please try again later'),
});

const loginRateLimiter = rateLimit({
  windowMs: RATE_LIMIT.AUTH_WINDOW_MS,
  max: RATE_LIMIT.AUTH_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: unifiedResponse(false, 'Too many attempts, please try again later'),
});

const profilePictureRateLimiter = rateLimit({
  windowMs: RATE_LIMIT.PROFILE_PICTURE_WINDOW_MS,
  max: RATE_LIMIT.PROFILE_PICTURE_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: unifiedResponse(false, 'Too many profile picture uploads. Please try again later.'),
});

const forgotPasswordStrictRateLimiter = rateLimit({
  windowMs: RATE_LIMIT.AUTH_WINDOW_MS,
  max: RATE_LIMIT.AUTH_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, res: Response) => {
    res.status(200).json(unifiedResponse(true, PASSWORD_RESET_REQUEST_MESSAGE));
  },
});

const passwordResetEmailRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  standardHeaders: false,
  legacyHeaders: false,
  keyGenerator: req => {
    const email = (req.body as { email: string }).email;
    return createHash('sha256').update(email).digest('hex');
  },
  handler: (_req: Request, res: Response) => {
    res.status(200).json(unifiedResponse(true, PASSWORD_RESET_REQUEST_MESSAGE));
  },
});

// Middleware to check host whitelist
/**
 * The function `hostWhitelist` checks if the request origin is in the allowed URLs whitelist and
 * either allows or denies access accordingly.
 * @param {string[]} allowedUrls - The `allowedUrls` parameter in the `hostWhitelist` function is an
 * array of strings that contains the URLs that are allowed to access the server. The function checks
 * if the `origin` header of the incoming request matches any of the URLs in the `allowedUrls` array to
 * determine if the
 * @returns A function that acts as a middleware to check if the request origin is whitelisted in the
 * provided `allowedUrls` array. If the origin is allowed, the middleware calls the `next()` function
 * to continue processing the request. If the origin is not allowed, it returns a 403 status with an
 * error message and stops further processing.
 */
const hostWhitelist = (allowedUrls: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { origin } = req.headers;

    if (!origin) {
      res.status(400).json(unifiedResponse(false, ERROR.ORIGIN_HEADER_IS_MISSING));
      return; // Exit to ensure no further middleware runs
    }

    if (allowedUrls.includes(origin as string)) {
      next(); // Host is whitelisted, continue processing the request
    } else {
      res.status(403).json(unifiedResponse(false, ERROR.ACCESS_FORBIDDEN));
      return; // Exit to stop further processing
    }
  };
};

export {
  authRateLimiter,
  forgotPasswordStrictRateLimiter,
  hostWhitelist,
  loginRateLimiter,
  passwordResetEmailRateLimiter,
  profilePictureRateLimiter,
  rateLimiter,
};
