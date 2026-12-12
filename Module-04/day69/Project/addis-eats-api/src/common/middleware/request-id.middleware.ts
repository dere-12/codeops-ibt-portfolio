import { Injectable } from '@nestjs/common';
import type { NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

type RequestWithPinoId = Request & { id?: string | number };

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const request = req as RequestWithPinoId;
    const incomingId = req.headers['x-request-id'];
    const id =
      (typeof incomingId === 'string' && incomingId.trim() !== ''
        ? incomingId
        : request.id?.toString()) ?? randomUUID();

    req.headers['x-request-id'] = id;
    res.setHeader('x-request-id', id);

    next();
  }
}
