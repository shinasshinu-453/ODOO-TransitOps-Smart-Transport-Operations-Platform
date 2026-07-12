import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { signToken } from '../../lib/jwt';

const router = Router();

const registerOrgSchema = z.object({
  orgName: z.string().min(2),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, or hyphens'),
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const signupSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['FLEET_MANAGER', 'DRIVER', 'SAFETY_OFFICER', 'FINANCIAL_ANALYST']).optional(),
  organizationId: z.string().min(1),
});

/**
 * POST /auth/register-org
 * Creates a new Organization + first Fleet Manager user atomically.
 * Returns a signed JWT with organizationId baked in.
 */
router.post('/register-org', async (req: Request, res: Response): Promise<void> => {
  const parsed = registerOrgSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { orgName, slug, name, email, password } = parsed.data;

  // Check slug uniqueness
  const existing = await prisma.organization.findUnique({ where: { slug } });
  if (existing) {
    res.status(409).json({ error: 'Organization slug already taken' });
    return;
  }

  // Check email uniqueness
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    res.status(409).json({ error: 'Email already registered' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  // Atomic creation of org + first user
  const { org, user } = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: { name: orgName, slug },
    });
    const user = await tx.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: 'FLEET_MANAGER',
        organizationId: org.id,
      },
    });
    return { org, user };
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    organizationId: org.id,
    orgName: org.name,
  });

  res.status(201).json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    org: { id: org.id, name: org.name, slug: org.slug },
  });
});

/**
 * POST /auth/login
 * Returns JWT with organizationId + orgName for tenant scoping.
 */
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { email },
    include: { organization: true },
  });

  if (!user) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  if (user.organization.subscriptionStatus === 'SUSPENDED') {
    res.status(403).json({ error: 'Organization subscription is suspended' });
    return;
  }

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    organizationId: user.organization.id,
    orgName: user.organization.name,
  });

  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    org: { id: user.organization.id, name: user.organization.name, slug: user.organization.slug },
  });
});

/**
 * POST /auth/signup
 * Join an existing organization (requires organizationId in body).
 * Used by Fleet Manager to invite team members.
 */
router.post('/signup', async (req: Request, res: Response): Promise<void> => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { name, email, password, role = 'DRIVER', organizationId } = parsed.data;

  const org = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!org) {
    res.status(404).json({ error: 'Organization not found' });
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ error: 'Email already registered' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { name, email, passwordHash, role, organizationId },
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    organizationId: org.id,
    orgName: org.name,
  });

  res.status(201).json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    org: { id: org.id, name: org.name, slug: org.slug },
  });
});

export default router;
