import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '../lib/jwt';
import { createTenantPrisma, TenantPrisma } from '../lib/tenantPrisma';

export interface AuthRequest extends Request {
  user?: JwtPayload;
  tenantDb?: TenantPrisma;
}

export function authenticate(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    const payload = verifyToken(token);
    req.user = payload;
    // Lazily create tenant-scoped Prisma client — injected into every request
    req.tenantDb = createTenantPrisma(payload.organizationId);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}
