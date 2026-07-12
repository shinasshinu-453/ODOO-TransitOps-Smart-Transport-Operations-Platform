import { prisma } from './prisma';

// Models that carry organizationId and need automatic tenant scoping
const ORG_SCOPED_MODELS = new Set([
  'user', 'vehicle', 'driver', 'trip',
  'maintenanceLog', 'fuelLog', 'expense',
  'vehicleDocument', 'maintenanceSchedule',
  'auditLog', 'safetyScoreHistory',
]);

function lcFirst(s: string) {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/**
 * Returns a Prisma client extended with automatic organizationId injection.
 *
 * findUnique CANNOT have extra where fields beyond its unique index,
 * so we redirect it to a raw findFirst on the base client with explicit org filter
 * — cross-tenant reads return null → callers convert to 404.
 */
export function createTenantPrisma(organizationId: string) {
  return prisma.$extends({
    query: {
      $allModels: {
        // ── findUnique: redirect to findFirst with org filter ────────────────
        async findUnique({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            // Bypass the extension chain; call base prisma findFirst explicitly
            // so that we don't violate Prisma's unique-constraint-only where rule.
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const result = await (prisma as any)[lcFirst(model)].findFirst({
              ...args,
              where: { ...args.where, organizationId },
            });
            return result;
          }
          return query(args);
        },

        async findUniqueOrThrow({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const result = await (prisma as any)[lcFirst(model)].findFirst({
              ...args,
              where: { ...args.where, organizationId },
            });
            if (!result) throw new Error(`${model} not found`);
            return result;
          }
          return query(args);
        },

        // ── Read operations ──────────────────────────────────────────────────
        async findMany({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            args.where = { ...args.where, organizationId };
          }
          return query(args);
        },

        async findFirst({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            args.where = { ...args.where, organizationId };
          }
          return query(args);
        },

        async findFirstOrThrow({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            args.where = { ...args.where, organizationId };
          }
          return query(args);
        },

        // ── Write operations ─────────────────────────────────────────────────
        async create({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            (args.data as Record<string, unknown>).organizationId = organizationId;
          }
          return query(args);
        },

        async createMany({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            const rows = Array.isArray(args.data) ? args.data : [args.data];
            rows.forEach((d: Record<string, unknown>) => { d.organizationId = organizationId; });
          }
          return query(args);
        },

        async update({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            (args.where as Record<string, unknown>).organizationId = organizationId;
          }
          return query(args);
        },

        async updateMany({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            args.where = { ...args.where, organizationId };
          }
          return query(args);
        },

        async upsert({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            (args.where as Record<string, unknown>).organizationId = organizationId;
            (args.create as Record<string, unknown>).organizationId = organizationId;
          }
          return query(args);
        },

        async delete({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            (args.where as Record<string, unknown>).organizationId = organizationId;
          }
          return query(args);
        },

        async deleteMany({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            args.where = { ...args.where, organizationId };
          }
          return query(args);
        },

        async count({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            args.where = { ...args.where, organizationId };
          }
          return query(args);
        },

        async aggregate({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            (args as Record<string, unknown>).where = {
              ...((args as Record<string, unknown>).where as object),
              organizationId,
            };
          }
          return query(args);
        },

        async groupBy({ model, args, query }) {
          if (ORG_SCOPED_MODELS.has(lcFirst(model))) {
            (args as Record<string, unknown>).where = {
              ...((args as Record<string, unknown>).where as object),
              organizationId,
            };
          }
          return query(args);
        },
      },
    },
  });
}

export type TenantPrisma = ReturnType<typeof createTenantPrisma>;
