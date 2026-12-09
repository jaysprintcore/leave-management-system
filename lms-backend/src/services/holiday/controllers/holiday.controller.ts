import { NextFunction, Request, Response } from 'express';
import { unifiedResponse } from 'uni-response';

import { ERROR } from '../../../common/constants/messages';
import {
  type CalendarQuery,
  type CreateHolidayInput,
  type HolidayAdminListQuery,
  type HolidayImpactQuery,
  type HolidayListQuery,
  type UpdateHolidayInput,
} from '../schemas/holiday.schema';
import { HolidayBulkError, HolidayService } from '../services/holiday.service';

export class HolidayController {
  constructor(private readonly holidayService: HolidayService) {}

  listPublic = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res
        .status(200)
        .json(await this.holidayService.listPublic(req.validatedQuery as HolidayListQuery));
    } catch (error) {
      next(error);
    }
  };

  listAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res
        .status(200)
        .json(await this.holidayService.listAdmin(req.validatedQuery as HolidayAdminListQuery));
    } catch (error) {
      next(error);
    }
  };

  getCalendar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      res
        .status(200)
        .json(
          await this.holidayService.getCalendar(req.userId, req.validatedQuery as CalendarQuery),
        );
    } catch (error) {
      next(error);
    }
  };

  getImpact = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res
        .status(200)
        .json(await this.holidayService.getImpact(req.validatedQuery as HolidayImpactQuery));
    } catch (error) {
      next(error);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      res
        .status(201)
        .json(await this.holidayService.create(req.body as CreateHolidayInput, req.userId));
    } catch (error) {
      next(error);
    }
  };

  createBulk = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      const { holidays } = req.body as { holidays: unknown[] };
      res.status(201).json(await this.holidayService.createBulk(holidays, req.userId));
    } catch (error) {
      if (error instanceof HolidayBulkError) {
        res
          .status(error.statusCode)
          .json(unifiedResponse(false, error.message, null, error.itemErrors));
        return;
      }
      next(error);
    }
  };

  update = async (
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      res
        .status(200)
        .json(
          await this.holidayService.update(
            req.params.id,
            req.body as UpdateHolidayInput,
            req.userId,
          ),
        );
    } catch (error) {
      next(error);
    }
  };

  remove = async (
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.userId) {
        res.status(401).json(unifiedResponse(false, ERROR.UNAUTHORIZED));
        return;
      }

      res.status(200).json(await this.holidayService.remove(req.params.id, req.userId));
    } catch (error) {
      next(error);
    }
  };
}
