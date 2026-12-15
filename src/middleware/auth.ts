import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/session-token.ts';

export interface AuthProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: string;
  department: string;
  semester: number;
  college: string;
  bio: string;
  avatarUrl: string;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  profile?: AuthProfile;
}

const INITIAL_ADMIN_EMAILS = new Set(['itzmejesse123@gmail.com']);

async function resolveBearerProfile(authHeader: string | undefined): Promise<AuthProfile | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  if (token.startsWith('sb_v1.')) {
    const payload = verifySessionToken(token);
    if (!payload) return null;
    const rows = await db
      .select()
      .from(profiles)
      .where(eq(profiles.uid, payload.uid))
      .limit(1);
    const user = rows[0];
    if (!user) return null;
    return {
      id: user.id,
      uid: user.uid,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      department: user.department,
      semester: user.semester,
      college: user.college,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      isActive: user.isActive,
    };
  }

  const decoded = await adminAuth.verifyIdToken(token);
  const email = (decoded.email ?? '').toLowerCase();
  const displayName = decoded.name || email.split('@')[0] || 'Student User';
  const avatarUrl = decoded.picture || '';
  const shouldBeAdmin = INITIAL_ADMIN_EMAILS.has(email);

  const existing = await db
    .select()
    .from(profiles)
    .where(eq(profiles.uid, decoded.uid))
    .limit(1);

  if (existing[0]) {
    const u = existing[0];
    if (shouldBeAdmin && u.role !== 'admin') {
      const updated = await db
        .update(profiles)
        .set({ role: 'admin', updatedAt: new Date() })
        .where(eq(profiles.id, u.id))
        .returning();
      const row = updated[0];
      return {
        id: row.id,
        uid: row.uid,
        email: row.email,
        fullName: row.fullName,
        role: row.role,
        department: row.department,
        semester: row.semester,
        college: row.college,
        bio: row.bio,
        avatarUrl: row.avatarUrl,
        isActive: row.isActive,
      };
    }
    return {
      id: u.id,
      uid: u.uid,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      department: u.department,
      semester: u.semester,
      college: u.college,
      bio: u.bio,
      avatarUrl: u.avatarUrl,
      isActive: u.isActive,
    };
  }

  const existingByEmail = email
    ? await db.select().from(profiles).where(eq(profiles.email, email)).limit(1)
    : [];

  if (existingByEmail[0]) {
    const updated = await db
      .update(profiles)
      .set({
        uid: decoded.uid,
        avatarUrl: existingByEmail[0].avatarUrl || avatarUrl,
        role: shouldBeAdmin ? 'admin' : existingByEmail[0].role,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, existingByEmail[0].id))
      .returning();
    const row = updated[0];
    return {
      id: row.id,
      uid: row.uid,
      email: row.email,
      fullName: row.fullName,
      role: row.role,
      department: row.department,
      semester: row.semester,
      college: row.college,
      bio: row.bio,
      avatarUrl: row.avatarUrl,
      isActive: row.isActive,
    };
  }

  const inserted = await db
    .insert(profiles)
    .values({
      uid: decoded.uid,
      email,
      fullName: displayName,
      role: shouldBeAdmin ? 'admin' : 'student',
      department: 'CSE',
      semester: 4,
      college: 'Institute of Engineering & Technology',
      avatarUrl,
    })
    .onConflictDoUpdate({
      target: profiles.uid,
      set: {
        email,
        updatedAt: new Date(),
      },
    })
    .returning();

  const created = inserted[0];
  return {
    id: created.id,
    uid: created.uid,
    email: created.email,
    fullName: created.fullName,
    role: created.role,
    department: created.department,
    semester: created.semester,
    college: created.college,
    bio: created.bio,
    avatarUrl: created.avatarUrl,
    isActive: created.isActive,
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const profile = await resolveBearerProfile(req.headers.authorization);
    if (!profile) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    if (!profile.isActive) {
      res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
      return;
    }
    req.profile = profile;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (req.headers.authorization) {
      const profile = await resolveBearerProfile(req.headers.authorization);
      if (profile && profile.isActive) {
        req.profile = profile;
      }
    }
  } catch {
    req.profile = undefined;
  }
  next();
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  if (!req.profile || req.profile.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
};
