import { NextFunction, Request, Response } from 'express';
import { unifiedResponse } from 'uni-response';
import { ZodSchema } from 'zod';

declare global {
  namespace Express {
    interface Request {
      validatedQuery?: unknown;
    }
  }
}

/**
 * Validation middleware for request data using Zod
 */
export const validateRequest = (schema: ZodSchema<unknown>) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const validationResult = schema.safeParse(req.body);

    if (!validationResult.success) {
      // Extract error messages
      const errorMessages = validationResult.error.issues.map(err => ({
        path: err.path.join('.'),
        message: err.message,
      }));

      // Send a response if validation fails
      res.status(400).json(unifiedResponse(false, 'Validation error', null, errorMessages));

      return; // Ensure no further middleware is called
    }

    // Attach parsed data to the request object (optional, but useful)
    req.body = validationResult.data;

    // Call next middleware if validation passes
    next();
  };
};

export const validateParams = (schema: ZodSchema<unknown>) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const validationResult = schema.safeParse(req.params);

    if (!validationResult.success) {
      const errorMessages = validationResult.error.issues.map(err => ({
        path: err.path.join('.'),
        message: err.message,
      }));

      res.status(400).json(unifiedResponse(false, 'Validation error', null, errorMessages));
      return;
    }

    next();
  };
};

export const validateQuery = (schema: ZodSchema<unknown>) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const validationResult = schema.safeParse(req.query);

    if (!validationResult.success) {
      const errorMessages = validationResult.error.issues.map(err => ({
        path: err.path.join('.'),
        message: err.message,
      }));

      res.status(400).json(unifiedResponse(false, 'Validation error', null, errorMessages));
      return;
    }

    req.validatedQuery = validationResult.data;
    next();
  };
};
