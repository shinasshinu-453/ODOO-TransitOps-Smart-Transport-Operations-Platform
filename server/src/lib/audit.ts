import { prisma } from '../lib/prisma';
import { JwtPayload } from '../lib/jwt';

interface AuditParams {
  user: JwtPayload;
  entityType: string;
  entityId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'STATUS_CHANGE';
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

/**
 * Fire-and-forget audit log writer.
 * Uses the RAW prisma (not tenant-scoped) because organizationId is
 * provided explicitly — avoids circular extension issues inside transactions.
 */
export async function logAudit(params: AuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        organizationId: params.user.organizationId,
        userId: params.user.userId,
        entityType: params.entityType,
        entityId: params.entityId,
        action: params.action,
        // Prisma requires InputJsonValue; cast via JSON round-trip strips typed keys
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        beforeState: params.before != null ? (params.before as any) : undefined,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        afterState: params.after != null ? (params.after as any) : undefined,
      },
    });
  } catch {
    // Audit failures must never break the main operation
  }
}
