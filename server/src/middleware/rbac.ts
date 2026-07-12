import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';

export function requireRole(roles: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthenticated' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: `This action requires one of: ${roles.join(', ')}` });
      return;
    }
    next();
  };
}

// Middleware that blocks suspended organizations from using the API
export async function requireActiveOrg(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  if (!req.user?.organizationId) {
    next();
    return;
  }
  try {
    const org = await prisma.organization.findUnique({ where: { id: req.user.organizationId } });
    if (org?.subscriptionStatus === 'SUSPENDED') {
      res.status(403).json({ error: 'Organization subscription is suspended. Contact support.' });
      return;
    }
    next();
  } catch {
    next();
  }
}
