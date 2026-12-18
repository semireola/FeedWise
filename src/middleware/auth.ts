import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateProfile, isAdminEmail } from '../db/queries.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  profile?: {
    id: number;
    uid: string;
    email: string;
    displayName: string | null;
    farmName: string | null;
    role: string;
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const email = decoded.email ?? '';
    const displayName = typeof decoded.name === 'string' ? decoded.name : null;
    req.profile = await getOrCreateProfile(decoded.uid, email, displayName);
    next();
  } catch (error) {
    console.error('Auth verification failed:', error);
    res.status(401).json({ error: 'Invalid or expired sign-in session.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.profile) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }
  const hasAdminRole =
    req.profile.role === 'admin' || isAdminEmail(req.profile.email);
  if (!hasAdminRole) {
    res.status(403).json({ error: 'Admin permission required.' });
    return;
  }
  next();
};
