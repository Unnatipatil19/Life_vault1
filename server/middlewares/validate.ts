import type { NextFunction, Request, Response } from 'express';

export type ValidatorFn = (req: Request) => void;

export function validateRequest(validator: ValidatorFn) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      validator(req);
      next();
    } catch (err) {
      next(err);
    }
  };
}
