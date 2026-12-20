import { Injectable } from '@nestjs/common';
import type { NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

type RequestWithId = Request & {
  id?: string | number;
};

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const request = req as RequestWithId;
    const incomingId = req.headers['x-request-id'];

    const id =
      (typeof incomingId === 'string' && incomingId.trim() !== ''
        ? incomingId
        : request.id?.toString()) ?? randomUUID();

    request.id = id;
    req.headers['x-request-id'] = id;
    res.setHeader('x-request-id', id);

    next();
  }
}
