import { NextFunction, Request, Response } from 'express';
import { unifiedResponse } from 'uni-response';

import { ERROR, PASSWORD_RESET_REQUEST_MESSAGE } from '../../../common/constants/messages';
import { type UserListQuery } from '../schemas/user-list.schema';
import { UserService } from '../services/user.service';
import {
  ChangePasswordInputTypes,
  CreateEmployeeInputTypes,
  LoginInputTypes,
  RefreshTokenInputTypes,
  RegisterInputTypes,
  UpdateEmployeeStatusInputTypes,
  UpdateLeaveSettingsInputTypes,
  UpdateProfileInputTypes,
} from '../types/user.types';
export class UserController {
  private userService: UserService;

  constructor(userService: UserService) {
    this.userService = userService;
  }

  heartbeat = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.userService.heartbeat();
      res.status(result.success ? 200 : 400).json(result);
    } catch (error) {
      next(error);
    }
  };

  login = async (
    req: Request<{}, {}, LoginInputTypes>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const loginInputObj: LoginInputTypes = req.body; // Map request body to Obj
      const result = await this.userService.login(loginInputObj);
      res.status(result.success ? 200 : 400).json(result);
    } catch (error) {
      next(error);
    }
  };

  refreshSession = async (
    req: Request<{}, {}, RefreshTokenInputTypes>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.userService.refreshSession(req.body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  logout = async (
    req: Request<{}, {}, RefreshTokenInputTypes>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.userService.logout(req.body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  register = async (
    req: Request<{}, {}, RegisterInputTypes>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const registerInputObj: RegisterInputTypes = req.body;
      const result = await this.userService.register(registerInputObj);
      res.status(result.success ? 201 : 400).json(result);
    } catch (error) {
      next(error);
    }
  };

  forgotPassword = async (
    req: Request<{}, {}, { email: string }>,
    res: Response,
  ): Promise<void> => {
    res.status(200).json(unifiedResponse(true, PASSWORD_RESET_REQUEST_MESSAGE));

    setImmediate(() => {
      void this.userService
        .requestPasswordReset(req.body.email, {
          ip: req.ip ?? null,
          userAgent: req.get('user-agent') ?? null,
        })
        .catch((error: unknown) => {
          req.log.error(
            { errorType: error instanceof Error ? error.name : 'UnknownError' },
            'Password reset request processing failed',
          );
        });
    });
  };

  validateResetPassword = async (
    req: Request<{}, {}, {}, { token: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    res.setHeader('Referrer-Policy', 'no-referrer');
    try {
      const result = await this.userService.validatePasswordResetToken(req.query.token);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  resetPassword = async (
    req: Request<{}, {}, { token: string; password: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    res.setHeader('Referrer-Policy', 'no-referrer');
    try {
      const result = await this.userService.resetPassword(req.body.token, req.body.password);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  listEmployees = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.userService.listEmployees(req.validatedQuery as UserListQuery);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  getEmployeeDetails = async (
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.userService.getEmployeeDetails(req.params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  updateEmployeeStatus = async (
    req: Request<{ id: string }, {}, UpdateEmployeeStatusInputTypes>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const actorId = req.userId;
      if (!actorId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.userService.updateEmployeeStatus(
        req.params.id,
        req.body.isActive,
        actorId,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  getLeaveSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.userService.getLeaveSettings();
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  updateLeaveSettings = async (
    req: Request<{}, {}, UpdateLeaveSettingsInputTypes>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const actorId = req.userId;
      if (!actorId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.userService.updateLeaveSettings(
        req.body.defaultAnnualQuota,
        actorId,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  createEmployee = async (
    req: Request<{}, {}, CreateEmployeeInputTypes>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const actorId = req.userId;
      if (!actorId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.userService.createEmployee(req.body, actorId);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  deleteEmployee = async (
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const actorId = req.userId;
      if (!actorId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.userService.deleteEmployee(req.params.id, actorId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  getProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId; // Set by the `auth` middleware
      if (!userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.userService.getProfile(userId);
      res.status(result.success ? 200 : 404).json(result);
    } catch (error) {
      next(error);
    }
  };

  updateProfile = async (
    req: Request<{}, {}, UpdateProfileInputTypes>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.userService.updateProfile(req.userId, req.body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  updateProfilePicture = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }
      if (!req.file) {
        res.status(400).json(unifiedResponse(false, 'A profile picture file is required'));
        return;
      }

      const result = await this.userService.updateProfilePicture(req.userId, req.file);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  removeProfilePicture = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.userService.removeProfilePicture(req.userId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  changePassword = async (
    req: Request<{}, {}, ChangePasswordInputTypes>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.userService.changePassword(
        req.userId,
        req.body.currentPassword,
        req.body.newPassword,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}
