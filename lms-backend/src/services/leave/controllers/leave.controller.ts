import { NextFunction, Request, Response } from 'express';
import { unifiedResponse } from 'uni-response';

import { ERROR } from '../../../common/constants/messages';
import { type LeavePreviewQuery } from '../schemas/leave.schema';
import { type LeaveListQuery } from '../schemas/leave-list.schema';
import { LeaveService } from '../services/leave.service';

export class LeaveController {
  constructor(private readonly leaveService: LeaveService) {}

  listRequests = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId || !req.role) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.leaveService.listRequests(
        req.userId,
        req.role,
        req.validatedQuery as LeaveListQuery,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  getBalance = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const requestedYear = req.query.year;
      if (requestedYear !== undefined && typeof requestedYear !== 'string') {
        res.status(400).json(unifiedResponse(false, 'A valid year is required'));
        return;
      }
      const year =
        typeof requestedYear === 'string' ? Number(requestedYear) : new Date().getUTCFullYear();
      if (!Number.isInteger(year) || year < 1900 || year > 9999) {
        res.status(400).json(unifiedResponse(false, 'A valid year is required'));
        return;
      }

      const result = await this.leaveService.getBalance(req.userId, year);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  previewRequest = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.leaveService.previewRequest(
        req.validatedQuery as LeavePreviewQuery,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  submitRequest = async (
    req: Request<
      {},
      {},
      {
        startDate: string;
        endDate: string;
        reason: string;
        dayType: 'FULL' | 'HALF_FIRST' | 'HALF_SECOND';
      }
    >,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.leaveService.submitRequest(req.userId, req.body);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  cancelRequest = async (
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.leaveService.cancelRequest(req.userId, req.params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  approveRequest = async (
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.leaveService.approveRequest(req.userId, req.params.id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  rejectRequest = async (
    req: Request<{ id: string }, {}, { reason: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const result = await this.leaveService.rejectRequest(
        req.userId,
        req.params.id,
        req.body.reason,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}
