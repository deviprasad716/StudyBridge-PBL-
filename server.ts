import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  downloads,
  noteFiles,
  notes,
  profiles,
  reports,
  reviews,
  savedNotes,
  subjects,
  verificationRequests,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import { createSessionToken, hashPassword, verifyPassword } from './src/lib/session-token.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthProfile,
  type AuthRequest,
} from './src/middleware/auth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.mimetype !== 'application/pdf' && ext !== '.pdf') {
      cb(new Error('Only PDF files (.pdf) are permitted.'));
      return;
    }
    cb(null, true);
  },
});

function sanitizeProfile(p: AuthProfile | typeof profiles.$inferSelect) {
  return {
    id: p.id,
    uid: p.uid,
    email: p.email,
    fullName: p.fullName,
    role: p.role,
    department: p.department,
    semester: p.semester,
    college: p.college,
    bio: p.bio,
    avatarUrl: p.avatarUrl,
    isActive: p.isActive,
  };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function parsePositiveInt(raw: unknown): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

// Lazy DB seeding middleware for API routes (no startup probe)
app.use('/api', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    await ensureSeeded();
    next();
  } catch (err) {
    console.error('Database initialization error:', err);
    res.status(500).json({ error: 'Database service unavailable. Please try again shortly.' });
  }
});

// ======================== AUTH ROUTES ========================

app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const fullName = String(req.body?.fullName ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const department = String(req.body?.department ?? 'CSE').trim() || 'CSE';
    const semester = Math.min(8, Math.max(1, Number(req.body?.semester ?? 1) || 1));
    const college = String(req.body?.college ?? '').trim();

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const existing = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
    if (existing[0]) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const uid = `local_${crypto.randomUUID()}`;
    const passwordHash = hashPassword(password);

    const [created] = await db
      .insert(profiles)
      .values({
        uid,
        email,
        fullName,
        passwordHash,
        role: 'student',
        department,
        semester,
        college,
      })
      .returning();

    const token = createSessionToken(created.uid, created.email);
    res.status(201).json({
      token,
      profile: sanitizeProfile(created),
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const rows = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
    const user = rows[0];
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: 'Account suspended. Contact an administrator.' });
      return;
    }

    const token = createSessionToken(user.uid, user.email);
    res.json({
      token,
      profile: sanitizeProfile(user),
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

app.post('/api/auth/session', requireAuth, (req: AuthRequest, res: Response) => {
  res.json({ profile: sanitizeProfile(req.profile!) });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res: Response) => {
  res.json({ profile: sanitizeProfile(req.profile!) });
});

app.patch('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const fullName = String(req.body?.fullName ?? req.profile!.fullName).trim();
    const department = String(req.body?.department ?? req.profile!.department).trim();
    const semester = Math.min(8, Math.max(1, Number(req.body?.semester ?? req.profile!.semester) || 1));
    const college = String(req.body?.college ?? req.profile!.college).trim();
    const bio = String(req.body?.bio ?? req.profile!.bio).trim();

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
      return;
    }

    const [updated] = await db
      .update(profiles)
      .set({
        fullName,
        department,
        semester,
        college,
        bio,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, req.profile!.id))
      .returning();

    res.json({ profile: sanitizeProfile(updated) });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

app.post('/api/auth/change-password', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const currentPassword = String(req.body?.currentPassword ?? '');
    const newPassword = String(req.body?.newPassword ?? '');

    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }

    const rows = await db.select().from(profiles).where(eq(profiles.id, req.profile!.id)).limit(1);
    const user = rows[0];
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (user.passwordHash && !verifyPassword(currentPassword, user.passwordHash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    await db
      .update(profiles)
      .set({
        passwordHash: hashPassword(newPassword),
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, user.id));

    res.json({ ok: true });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

// ======================== PUBLIC DISCOVERY & STATS ========================

app.get('/api/stats', async (_req: Request, res: Response) => {
  try {
    const [studentCount] = await db
      .select({ value: count() })
      .from(profiles)
      .where(eq(profiles.role, 'student'));
    const [totalNotesCount] = await db.select({ value: count() }).from(notes);
    const [verifiedCount] = await db
      .select({ value: count() })
      .from(notes)
      .where(eq(notes.verificationStatus, 'Verified'));
    const [downloadsSum] = await db
      .select({ value: sql<number>`coalesce(sum(${notes.downloadCount}), 0)` })
      .from(notes)
      .where(eq(notes.verificationStatus, 'Verified'));

    const deptCounts = await db
      .select({
        department: notes.department,
        total: count(),
      })
      .from(notes)
      .where(eq(notes.verificationStatus, 'Verified'))
      .groupBy(notes.department);

    res.json({
      totalStudents: Number(studentCount?.value ?? 0),
      totalNotes: Number(totalNotesCount?.value ?? 0),
      verifiedResources: Number(verifiedCount?.value ?? 0),
      totalDownloads: Number(downloadsSum?.value ?? 0),
      departments: deptCounts.map((d) => ({
        department: d.department,
        count: Number(d.total),
      })),
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Failed to load platform statistics.' });
  }
});

app.get('/api/subjects', async (req: Request, res: Response) => {
  try {
    const department = String(req.query['department'] ?? '').trim();
    const semester = Number(req.query['semester'] ?? 0);

    const conditions = [];
    if (department && department !== 'All') {
      conditions.push(eq(subjects.department, department));
    }
    if (semester > 0) {
      conditions.push(eq(subjects.semester, semester));
    }

    const rows =
      conditions.length > 0
        ? await db.select().from(subjects).where(and(...conditions)).orderBy(subjects.semester, subjects.code)
        : await db.select().from(subjects).orderBy(subjects.semester, subjects.code);

    res.json({ subjects: rows });
  } catch (err) {
    console.error('Subjects error:', err);
    res.status(500).json({ error: 'Failed to load subjects.' });
  }
});

app.get('/api/notes', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const q = String(req.query['q'] ?? '').trim();
    const department = String(req.query['department'] ?? '').trim();
    const semester = Number(req.query['semester'] ?? 0);
    const subject = String(req.query['subject'] ?? '').trim();
    const moduleFilter = String(req.query['module'] ?? '').trim();
    const academicYear = String(req.query['academicYear'] ?? '').trim();
    const fileType = String(req.query['fileType'] ?? '').trim();
    const sourceFilter = String(req.query['source'] ?? '').trim();
    const sort = String(req.query['sort'] ?? 'latest').trim();
    const limit = Math.min(100, Math.max(1, Number(req.query['limit'] ?? 40) || 40));

    const conditions = [eq(notes.verificationStatus, 'Verified')];

    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(notes.title, pattern),
          ilike(notes.subjectName, pattern),
          ilike(notes.description, pattern),
          ilike(notes.uploaderName, pattern),
        )!,
      );
    }
    if (department && department !== 'All') {
      conditions.push(eq(notes.department, department));
    }
    if (semester > 0) {
      conditions.push(eq(notes.semester, semester));
    }
    if (subject && subject !== 'All') {
      conditions.push(ilike(notes.subjectName, `%${subject}%`));
    }
    if (moduleFilter && moduleFilter !== 'All') {
      conditions.push(eq(notes.module, moduleFilter));
    }
    if (academicYear && academicYear !== 'All') {
      conditions.push(eq(notes.academicYear, academicYear));
    }
    if (fileType && fileType !== 'All') {
      conditions.push(eq(notes.fileType, fileType));
    }
    if (sourceFilter === 'community') {
      conditions.push(eq(notes.isSample, false));
    } else if (sourceFilter === 'sample') {
      conditions.push(eq(notes.isSample, true));
    }

    const orderBy =
      sort === 'downloads'
        ? [desc(notes.downloadCount), desc(notes.createdAt)]
        : sort === 'rating'
          ? [desc(notes.averageRating), desc(notes.ratingCount), desc(notes.downloadCount)]
          : [desc(notes.createdAt)];

    const list = await db
      .select()
      .from(notes)
      .where(and(...conditions))
      .orderBy(...orderBy)
      .limit(limit);

    let savedIds = new Set<number>();
    if (req.profile) {
      const savedRows = await db
        .select({ noteId: savedNotes.noteId })
        .from(savedNotes)
        .where(eq(savedNotes.userId, req.profile.id));
      savedIds = new Set(savedRows.map((s) => s.noteId));
    }

    res.json({
      notes: list.map((n) => ({
        ...n,
        isSaved: savedIds.has(n.id),
      })),
    });
  } catch (err) {
    console.error('List notes error:', err);
    res.status(500).json({ error: 'Failed to load notes.' });
  }
});

app.get('/api/notes/:id', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }

    const rows = await db.select().from(notes).where(eq(notes.id, id)).limit(1);
    const note = rows[0];
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const isOwner = req.profile?.id === note.uploaderId;
    const isAdmin = req.profile?.role === 'admin';
    if (note.verificationStatus !== 'Verified' && !isOwner && !isAdmin) {
      res.status(403).json({ error: 'This resource is not publicly available yet.' });
      return;
    }

    const [uploader] = await db
      .select({
        id: profiles.id,
        fullName: profiles.fullName,
        department: profiles.department,
        semester: profiles.semester,
        college: profiles.college,
        bio: profiles.bio,
        avatarUrl: profiles.avatarUrl,
      })
      .from(profiles)
      .where(eq(profiles.id, note.uploaderId))
      .limit(1);

    const reviewRows = await db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
        userId: reviews.userId,
        reviewerName: profiles.fullName,
        reviewerDepartment: profiles.department,
      })
      .from(reviews)
      .innerJoin(profiles, eq(reviews.userId, profiles.id))
      .where(eq(reviews.noteId, note.id))
      .orderBy(desc(reviews.createdAt));

    const relatedRows = await db
      .select()
      .from(notes)
      .where(
        and(
          eq(notes.verificationStatus, 'Verified'),
          eq(notes.department, note.department),
          sql`${notes.id} <> ${note.id}`,
        ),
      )
      .orderBy(desc(notes.downloadCount))
      .limit(3);

    let isSaved = false;
    if (req.profile) {
      const saved = await db
        .select({ id: savedNotes.id })
        .from(savedNotes)
        .where(and(eq(savedNotes.noteId, note.id), eq(savedNotes.userId, req.profile.id)))
        .limit(1);
      isSaved = saved.length > 0;
    }

    res.json({
      note: { ...note, isSaved },
      uploader: uploader ?? null,
      reviews: reviewRows,
      relatedNotes: relatedRows,
    });
  } catch (err) {
    console.error('Get note detail error:', err);
    res.status(500).json({ error: 'Failed to load note details.' });
  }
});

// Protected binary PDF endpoint — blocks unauthorized download of pending/rejected notes
app.get('/api/notes/:id/file', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }

    const rows = await db.select().from(notes).where(eq(notes.id, id)).limit(1);
    const note = rows[0];
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const isOwner = req.profile?.id === note.uploaderId;
    const isAdmin = req.profile?.role === 'admin';
    if (note.verificationStatus !== 'Verified' && !isOwner && !isAdmin) {
      res.status(403).json({ error: 'Unauthorized: Unverified or rejected resources cannot be accessed.' });
      return;
    }

    const fileRows = await db.select().from(noteFiles).where(eq(noteFiles.noteId, note.id)).limit(1);
    const fileRow = fileRows[0];
    if (!fileRow) {
      res.status(404).json({ error: 'PDF file binary not found.' });
      return;
    }

    const buffer = Buffer.from(fileRow.fileDataBase64, 'base64');
    const disposition = req.query['download'] === '1' ? 'attachment' : 'inline';
    const safeFileName = note.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeFileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  } catch (err) {
    console.error('Serve PDF error:', err);
    res.status(500).json({ error: 'Failed to load PDF file.' });
  }
});

app.post('/api/notes/:id/download', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }

    const rows = await db.select().from(notes).where(eq(notes.id, id)).limit(1);
    const note = rows[0];
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    if (note.verificationStatus !== 'Verified') {
      res.status(403).json({ error: 'Only verified notes can be counted as public downloads.' });
      return;
    }

    const [updated] = await db
      .update(notes)
      .set({ downloadCount: sql`${notes.downloadCount} + 1` })
      .where(eq(notes.id, id))
      .returning({ downloadCount: notes.downloadCount });

    if (req.profile) {
      await db.insert(downloads).values({
        noteId: id,
        userId: req.profile.id,
      });
    }

    res.json({ downloadCount: updated.downloadCount });
  } catch (err) {
    console.error('Record download error:', err);
    res.status(500).json({ error: 'Failed to record download.' });
  }
});

// ======================== STUDENT PROTECTED WORKFLOWS ========================

app.post('/api/notes', requireAuth, (req: AuthRequest, res: Response, next: NextFunction) => {
  upload.single('file')(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'PDF file exceeds the 10 MB size limit.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    if (err instanceof Error) {
      res.status(400).json({ error: err.message });
      return;
    }
    next();
  });
}, async (req: AuthRequest, res: Response) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'A PDF file is required.' });
      return;
    }

    // Validate PDF magic bytes header (%PDF-)
    if (file.buffer.length < 5 || file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      res.status(400).json({ error: 'Invalid PDF file signature. Please upload a genuine PDF document.' });
      return;
    }

    const title = String(req.body?.title ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    const department = String(req.body?.department ?? '').trim();
    const semester = Number(req.body?.semester ?? 0);
    const subjectName = String(req.body?.subjectName ?? '').trim();
    const subjectId = parsePositiveInt(req.body?.subjectId);
    const moduleName = String(req.body?.module ?? '').trim();
    const academicYear = String(req.body?.academicYear ?? '').trim();
    const fileType = String(req.body?.fileType ?? 'Lecture Notes').trim();

    if (title.length < 4 || title.length > 160) {
      res.status(400).json({ error: 'Note title must be between 4 and 160 characters.' });
      return;
    }
    if (description.length < 15) {
      res.status(400).json({ error: 'Description must be at least 15 characters.' });
      return;
    }
    if (!department || semester < 1 || semester > 8 || !subjectName || !moduleName || !academicYear) {
      res.status(400).json({ error: 'Department, semester, subject, module, and academic year are required.' });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [createdNote] = await tx
        .insert(notes)
        .values({
          title,
          description,
          department,
          semester,
          subjectId,
          subjectName,
          module: moduleName,
          academicYear,
          fileType,
          fileName: file.originalname,
          fileSize: file.size,
          mimeType: 'application/pdf',
          uploaderId: req.profile!.id,
          uploaderName: req.profile!.fullName,
          verificationStatus: 'Pending Verification',
          rejectionReason: '',
          isSample: false,
        })
        .returning();

      await tx.insert(noteFiles).values({
        noteId: createdNote.id,
        fileDataBase64: file.buffer.toString('base64'),
      });

      await tx.insert(verificationRequests).values({
        noteId: createdNote.id,
        submittedById: req.profile!.id,
        status: 'Pending Verification',
        notes: 'Submitted for academic verification review.',
      });

      return createdNote;
    });

    res.status(201).json({ note: result });
  } catch (err) {
    console.error('Upload note error:', err);
    res.status(500).json({ error: 'Failed to upload note. Please try again.' });
  }
});

app.patch('/api/notes/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }

    const rows = await db.select().from(notes).where(eq(notes.id, id)).limit(1);
    const existing = rows[0];
    if (!existing) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    if (existing.uploaderId !== req.profile!.id && req.profile!.role !== 'admin') {
      res.status(403).json({ error: 'You can only edit your own uploaded notes.' });
      return;
    }

    const title = String(req.body?.title ?? existing.title).trim();
    const description = String(req.body?.description ?? existing.description).trim();
    const moduleName = String(req.body?.module ?? existing.module).trim();
    const academicYear = String(req.body?.academicYear ?? existing.academicYear).trim();

    if (title.length < 4 || description.length < 15) {
      res.status(400).json({ error: 'Title and description are required.' });
      return;
    }

    const nextStatus =
      req.profile!.role === 'admin' ? existing.verificationStatus : 'Pending Verification';

    const [updated] = await db
      .update(notes)
      .set({
        title,
        description,
        module: moduleName,
        academicYear,
        verificationStatus: nextStatus,
        rejectionReason: nextStatus === 'Pending Verification' ? '' : existing.rejectionReason,
        updatedAt: new Date(),
      })
      .where(eq(notes.id, id))
      .returning();

    res.json({ note: updated });
  } catch (err) {
    console.error('Edit note error:', err);
    res.status(500).json({ error: 'Failed to update note.' });
  }
});

app.delete('/api/notes/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }

    const rows = await db.select().from(notes).where(eq(notes.id, id)).limit(1);
    const existing = rows[0];
    if (!existing) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    if (existing.uploaderId !== req.profile!.id && req.profile!.role !== 'admin') {
      res.status(403).json({ error: 'You can only delete your own uploaded notes.' });
      return;
    }

    await db.delete(notes).where(eq(notes.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete note error:', err);
    res.status(500).json({ error: 'Failed to delete note.' });
  }
});

app.post('/api/notes/:id/save', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }

    const noteRows = await db.select().from(notes).where(eq(notes.id, id)).limit(1);
    if (!noteRows[0] || noteRows[0].verificationStatus !== 'Verified') {
      res.status(404).json({ error: 'Verified note not found.' });
      return;
    }

    const existing = await db
      .select()
      .from(savedNotes)
      .where(and(eq(savedNotes.noteId, id), eq(savedNotes.userId, req.profile!.id)))
      .limit(1);

    if (existing[0]) {
      await db.delete(savedNotes).where(eq(savedNotes.id, existing[0].id));
      res.json({ saved: false });
      return;
    }

    await db.insert(savedNotes).values({
      noteId: id,
      userId: req.profile!.id,
    });
    res.json({ saved: true });
  } catch (err) {
    console.error('Save note toggle error:', err);
    res.status(500).json({ error: 'Failed to update saved status.' });
  }
});

app.post('/api/notes/:id/reviews', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }

    const rating = Number(req.body?.rating ?? 0);
    const comment = String(req.body?.comment ?? '').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
      return;
    }
    if (comment.length < 4 || comment.length > 800) {
      res.status(400).json({ error: 'Review comment must be between 4 and 800 characters.' });
      return;
    }

    const noteRows = await db.select().from(notes).where(eq(notes.id, id)).limit(1);
    const note = noteRows[0];
    if (!note || note.verificationStatus !== 'Verified') {
      res.status(404).json({ error: 'Only verified notes can be reviewed.' });
      return;
    }

    const result = await db.transaction(async (tx) => {
      await tx
        .insert(reviews)
        .values({
          noteId: id,
          userId: req.profile!.id,
          rating,
          comment,
        })
        .onConflictDoUpdate({
          target: [reviews.noteId, reviews.userId],
          set: { rating, comment, createdAt: new Date() },
        });

      const statsRows = await tx
        .select({
          avg: sql<number>`coalesce(avg(${reviews.rating}), 0)`,
          cnt: count(),
        })
        .from(reviews)
        .where(eq(reviews.noteId, id));

      const avg = Number(Number(statsRows[0]?.avg ?? 0).toFixed(2));
      const cnt = Number(statsRows[0]?.cnt ?? 0);

      await tx
        .update(notes)
        .set({ averageRating: avg, ratingCount: cnt })
        .where(eq(notes.id, id));

      return { averageRating: avg, ratingCount: cnt };
    });

    res.status(201).json(result);
  } catch (err) {
    console.error('Submit review error:', err);
    res.status(500).json({ error: 'Failed to submit review.' });
  }
});

app.post('/api/notes/:id/report', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }

    const reason = String(req.body?.reason ?? '').trim();
    const details = String(req.body?.details ?? '').trim();
    const allowedReasons = new Set([
      'Incorrect Notes',
      'Duplicate File',
      'Irrelevant or Low Quality',
      'Copyright / Inappropriate',
    ]);

    if (!allowedReasons.has(reason)) {
      res.status(400).json({ error: 'Please select a valid report reason.' });
      return;
    }

    const noteRows = await db.select().from(notes).where(eq(notes.id, id)).limit(1);
    if (!noteRows[0]) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const [created] = await db
      .insert(reports)
      .values({
        noteId: id,
        reporterId: req.profile!.id,
        reason,
        details,
        status: 'Open',
      })
      .returning();

    res.status(201).json({ report: created });
  } catch (err) {
    console.error('Report note error:', err);
    res.status(500).json({ error: 'Failed to submit report.' });
  }
});

app.get('/api/dashboard/student', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.profile!.id;

    const uploadedNotes = await db
      .select()
      .from(notes)
      .where(eq(notes.uploaderId, userId))
      .orderBy(desc(notes.createdAt));

    const savedRows = await db
      .select({
        savedAt: savedNotes.createdAt,
        note: notes,
      })
      .from(savedNotes)
      .innerJoin(notes, eq(savedNotes.noteId, notes.id))
      .where(and(eq(savedNotes.userId, userId), eq(notes.verificationStatus, 'Verified')))
      .orderBy(desc(savedNotes.createdAt));

    const downloadHistory = await db
      .select({
        id: downloads.id,
        downloadedAt: downloads.downloadedAt,
        noteId: notes.id,
        title: notes.title,
        subjectName: notes.subjectName,
        department: notes.department,
        semester: notes.semester,
        fileType: notes.fileType,
      })
      .from(downloads)
      .innerJoin(notes, eq(downloads.noteId, notes.id))
      .where(eq(downloads.userId, userId))
      .orderBy(desc(downloads.downloadedAt))
      .limit(30);

    const totalDownloadsReceived = uploadedNotes.reduce((sum, n) => sum + n.downloadCount, 0);

    res.json({
      profile: sanitizeProfile(req.profile!),
      summary: {
        totalUploaded: uploadedNotes.length,
        verifiedUploaded: uploadedNotes.filter((n) => n.verificationStatus === 'Verified').length,
        pendingUploaded: uploadedNotes.filter((n) => n.verificationStatus === 'Pending Verification').length,
        totalDownloadsReceived,
        savedCount: savedRows.length,
        downloadsMade: downloadHistory.length,
      },
      uploadedNotes,
      savedNotes: savedRows.map((r) => ({ ...r.note, savedAt: r.savedAt, isSaved: true })),
      downloadHistory,
    });
  } catch (err) {
    console.error('Student dashboard error:', err);
    res.status(500).json({ error: 'Failed to load student dashboard.' });
  }
});

// ======================== ADMIN DASHBOARD ROUTES ========================

app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const [studentsCount] = await db
      .select({ value: count() })
      .from(profiles)
      .where(eq(profiles.role, 'student'));
    const [totalNotesCount] = await db.select({ value: count() }).from(notes);
    const [pendingCount] = await db
      .select({ value: count() })
      .from(notes)
      .where(eq(notes.verificationStatus, 'Pending Verification'));
    const [verifiedCount] = await db
      .select({ value: count() })
      .from(notes)
      .where(eq(notes.verificationStatus, 'Verified'));
    const [rejectedCount] = await db
      .select({ value: count() })
      .from(notes)
      .where(eq(notes.verificationStatus, 'Rejected'));
    const [openReportsCount] = await db
      .select({ value: count() })
      .from(reports)
      .where(eq(reports.status, 'Open'));
    const [totalReportsCount] = await db.select({ value: count() }).from(reports);

    const deptBreakdown = await db
      .select({
        department: notes.department,
        total: count(),
        downloads: sql<number>`coalesce(sum(${notes.downloadCount}), 0)`,
      })
      .from(notes)
      .groupBy(notes.department);

    const statusBreakdown = await db
      .select({
        status: notes.verificationStatus,
        total: count(),
      })
      .from(notes)
      .groupBy(notes.verificationStatus);

    res.json({
      metrics: {
        totalStudents: Number(studentsCount?.value ?? 0),
        totalNotes: Number(totalNotesCount?.value ?? 0),
        pendingNotes: Number(pendingCount?.value ?? 0),
        verifiedNotes: Number(verifiedCount?.value ?? 0),
        rejectedNotes: Number(rejectedCount?.value ?? 0),
        openReports: Number(openReportsCount?.value ?? 0),
        totalReports: Number(totalReportsCount?.value ?? 0),
      },
      deptBreakdown: deptBreakdown.map((d) => ({
        department: d.department,
        total: Number(d.total),
        downloads: Number(d.downloads),
      })),
      statusBreakdown: statusBreakdown.map((s) => ({
        status: s.status,
        total: Number(s.total),
      })),
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Failed to load admin analytics.' });
  }
});

app.get('/api/admin/notes', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const status = String(req.query['status'] ?? 'All').trim();
    const q = String(req.query['q'] ?? '').trim();

    const conditions = [];
    if (status && status !== 'All') {
      conditions.push(eq(notes.verificationStatus, status));
    }
    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(notes.title, pattern),
          ilike(notes.subjectName, pattern),
          ilike(notes.uploaderName, pattern),
        )!,
      );
    }

    const rows =
      conditions.length > 0
        ? await db.select().from(notes).where(and(...conditions)).orderBy(desc(notes.createdAt))
        : await db.select().from(notes).orderBy(desc(notes.createdAt));

    res.json({ notes: rows });
  } catch (err) {
    console.error('Admin notes list error:', err);
    res.status(500).json({ error: 'Failed to fetch notes for administration.' });
  }
});

app.patch('/api/admin/notes/:id/verify', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }

    const decision = String(req.body?.status ?? '').trim();
    const rejectionReason = String(req.body?.rejectionReason ?? '').trim();
    const reviewNotes = String(req.body?.notes ?? '').trim();

    if (decision !== 'Verified' && decision !== 'Rejected' && decision !== 'Pending Verification') {
      res.status(400).json({ error: 'Invalid verification status.' });
      return;
    }
    if (decision === 'Rejected' && rejectionReason.length < 6) {
      res.status(400).json({ error: 'Please provide a clear rejection reason (at least 6 characters).' });
      return;
    }

    const existingRows = await db.select().from(notes).where(eq(notes.id, id)).limit(1);
    const existing = existingRows[0];
    if (!existing) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const updated = await db.transaction(async (tx) => {
      const [note] = await tx
        .update(notes)
        .set({
          verificationStatus: decision,
          rejectionReason: decision === 'Rejected' ? rejectionReason : '',
          updatedAt: new Date(),
        })
        .where(eq(notes.id, id))
        .returning();

      await tx.insert(verificationRequests).values({
        noteId: id,
        submittedById: existing.uploaderId,
        reviewedById: req.profile!.id,
        status: decision,
        notes: decision === 'Rejected' ? rejectionReason : reviewNotes || 'Approved by academic admin.',
        reviewedAt: new Date(),
      });

      return note;
    });

    res.json({ note: updated });
  } catch (err) {
    console.error('Verify note error:', err);
    res.status(500).json({ error: 'Failed to update verification status.' });
  }
});

app.get('/api/admin/reports', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: reports.id,
        noteId: reports.noteId,
        reason: reports.reason,
        details: reports.details,
        status: reports.status,
        adminNote: reports.adminNote,
        createdAt: reports.createdAt,
        noteTitle: notes.title,
        noteStatus: notes.verificationStatus,
        noteSubject: notes.subjectName,
        reporterName: profiles.fullName,
        reporterEmail: profiles.email,
      })
      .from(reports)
      .innerJoin(notes, eq(reports.noteId, notes.id))
      .innerJoin(profiles, eq(reports.reporterId, profiles.id))
      .orderBy(desc(reports.createdAt));

    res.json({ reports: rows });
  } catch (err) {
    console.error('Admin reports error:', err);
    res.status(500).json({ error: 'Failed to load reported notes.' });
  }
});

app.patch('/api/admin/reports/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid report ID.' });
      return;
    }

    const status = String(req.body?.status ?? '').trim();
    const adminNote = String(req.body?.adminNote ?? '').trim();
    const rejectNote = Boolean(req.body?.rejectNote);

    if (!['Open', 'Reviewed', 'Resolved', 'Dismissed'].includes(status)) {
      res.status(400).json({ error: 'Invalid report status.' });
      return;
    }

    const rows = await db.select().from(reports).where(eq(reports.id, id)).limit(1);
    const existing = rows[0];
    if (!existing) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    const updated = await db.transaction(async (tx) => {
      const [rep] = await tx
        .update(reports)
        .set({ status, adminNote })
        .where(eq(reports.id, id))
        .returning();

      if (rejectNote) {
        await tx
          .update(notes)
          .set({
            verificationStatus: 'Rejected',
            rejectionReason: adminNote || `Flagged following student report: ${existing.reason}`,
            updatedAt: new Date(),
          })
          .where(eq(notes.id, existing.noteId));
      }

      return rep;
    });

    res.json({ report: updated });
  } catch (err) {
    console.error('Update report error:', err);
    res.status(500).json({ error: 'Failed to update report.' });
  }
});

app.get('/api/admin/users', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const users = await db
      .select({
        id: profiles.id,
        uid: profiles.uid,
        email: profiles.email,
        fullName: profiles.fullName,
        role: profiles.role,
        department: profiles.department,
        semester: profiles.semester,
        college: profiles.college,
        isActive: profiles.isActive,
        createdAt: profiles.createdAt,
      })
      .from(profiles)
      .orderBy(desc(profiles.createdAt));

    const uploadCounts = await db
      .select({
        uploaderId: notes.uploaderId,
        total: count(),
      })
      .from(notes)
      .groupBy(notes.uploaderId);

    const countMap = new Map(uploadCounts.map((u) => [u.uploaderId, Number(u.total)]));

    res.json({
      users: users.map((u) => ({
        ...u,
        uploadCount: countMap.get(u.id) ?? 0,
      })),
    });
  } catch (err) {
    console.error('Admin users error:', err);
    res.status(500).json({ error: 'Failed to fetch user directory.' });
  }
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }

    if (id === req.profile!.id) {
      res.status(400).json({ error: 'You cannot alter your own admin role or active status.' });
      return;
    }

    const rows = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
    const target = rows[0];
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const role = req.body?.role !== undefined ? String(req.body.role) : target.role;
    const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : target.isActive;

    if (role !== 'student' && role !== 'admin') {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }

    const [updated] = await db
      .update(profiles)
      .set({ role, isActive, updatedAt: new Date() })
      .where(eq(profiles.id, id))
      .returning();

    res.json({ user: sanitizeProfile(updated) });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: 'Failed to update user.' });
  }
});

// ======================== VITE / STATIC FRONTEND ========================

async function startServer() {
  const port = Number(process.env['PORT'] ?? 3000) || 3000;
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`StudyBridge server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
