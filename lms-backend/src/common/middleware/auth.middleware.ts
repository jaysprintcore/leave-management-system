import { NextFunction, Request, Response } from 'express';
import jwt, { Secret } from 'jsonwebtoken';
import { unifiedResponse } from 'uni-response';

import { env } from '../config/env-config';
import { PrismaService } from '../database/prisma.config';

// Environment variable for JWT secret
const secret: Secret = env.JWT_SECRET as string;
const prisma = PrismaService.getInstance().client;

// AuthPayload interface
interface AuthPayload {
  userId: string;
  iat?: number;
}

// Augment the Express Request object to include custom properties
declare global {
  namespace Express {
    interface Request {
      userId?: string;
      role?: string;
    }
  }
}

/**
 * Authentication Service Class
 * Contains methods for authentication and role-based access control.
 */
class AuthService {
  private secret: Secret;

  constructor(secret: Secret) {
    this.secret = secret;
  }

  /**
   * Authenticate and validate the JWT token
   */
  public auth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
      res.status(401).json(unifiedResponse(false, 'No token provided'));
      return; // Ensures the middleware ends
    }

    let decodedToken: AuthPayload;
    try {
      const decoded = jwt.verify(token, this.secret);
      if (typeof decoded === 'string' || typeof decoded.userId !== 'string') {
        throw new Error('Invalid token payload');
      }
      decodedToken = {
        userId: decoded.userId,
        iat: typeof decoded.iat === 'number' ? decoded.iat : undefined,
      };
    } catch {
      res.status(401).json(unifiedResponse(false, 'Invalid token'));
      return;
    }

    try {
      const user = await prisma.user.findFirst({
        where: {
          id: decodedToken.userId,
          isActive: true,
          deletedAt: null,
        },
        select: { id: true, role: true, passwordChangedAt: true },
      });

      if (!user) {
        res.status(401).json(unifiedResponse(false, 'User account is inactive'));
        return;
      }

      if (
        user.passwordChangedAt &&
        (decodedToken.iat === undefined ||
          decodedToken.iat * 1000 < user.passwordChangedAt.getTime())
      ) {
        res.status(401).json(unifiedResponse(false, 'Session expired. Please sign in again.'));
        return;
      }

      req.userId = user.id;
      req.role = user.role;
      next();
    } catch (error) {
      next(error);
    }
  };

  /**
   * Check if the user has the required role(s)
   */
  public checkUserRole(allowedRoles: string[]) {
    return (req: Request, res: Response, next: NextFunction): void => {
      if (!req.userId || !req.role) {
        res.status(401).json(unifiedResponse(false, 'Authentication required'));
        return;
      }

      if (!allowedRoles.includes(req.role)) {
        res.status(403).json(unifiedResponse(false, 'Forbidden: Insufficient permissions'));
        return;
      }

      next();
    };
  }
}

// Instantiate AuthService
const authService = new AuthService(secret);

// Export methods for use in routes
export const auth = authService.auth.bind(authService);
export const checkUserRole = authService.checkUserRole.bind(authService);
