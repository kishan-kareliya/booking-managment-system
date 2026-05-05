import { Request, Response, NextFunction } from 'express';

export const errorHandler = (err: Error, req: Request, res: Response, next: NextFunction): void => {
  console.error('Error:', err);
  if (err.message.includes('duplicate key')) {
    res.status(409).json({ error: 'Record already exists' });
    return;
  }
  if (err.message.includes('exclusion constraint')) {
    res.status(409).json({ error: 'Time slot conflict: another booking exists for this time' });
    return;
  }
  res.status(500).json({ error: err.message || 'Internal server error' });
};

export const notFound = (req: Request, res: Response): void => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
};
