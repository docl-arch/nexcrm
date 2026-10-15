import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'nexcrm-fallback-secret-key-2026';

export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  if (req.originalUrl === '/api/users/login' || req.originalUrl === '/api/health' || req.originalUrl.startsWith('/api/uploads')) {
    return next();
  }

  try {
    const authHeader = req.headers.authorization;
    let token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

    if (!token && req.query.token) {
      token = req.query.token as string;
    }

    if (!token) {
      return res.status(401).json({ error: 'Autorisierung fehlt' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    (req as any).user = decoded;
    
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(401).json({ error: 'Ungültiges Token' });
  }
};
