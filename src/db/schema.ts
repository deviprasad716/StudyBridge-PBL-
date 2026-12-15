import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('student'),
  department: text('department').notNull().default('CSE'),
  semester: integer('semester').notNull().default(1),
  college: text('college').notNull().default(''),
  bio: text('bio').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  department: text('department').notNull(),
  semester: integer('semester').notNull(),
  description: text('description').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notes = pgTable('notes', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  department: text('department').notNull(),
  semester: integer('semester').notNull(),
  subjectId: integer('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
  subjectName: text('subject_name').notNull(),
  module: text('module').notNull(),
  academicYear: text('academic_year').notNull(),
  fileType: text('file_type').notNull().default('Lecture Notes'),
  fileName: text('file_name').notNull(),
  fileSize: integer('file_size').notNull(),
  mimeType: text('mime_type').notNull().default('application/pdf'),
  uploaderId: integer('uploader_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  uploaderName: text('uploader_name').notNull(),
  verificationStatus: text('verification_status').notNull().default('Pending Verification'),
  rejectionReason: text('rejection_reason').notNull().default(''),
  isSample: boolean('is_sample').notNull().default(false),
  downloadCount: integer('download_count').notNull().default(0),
  averageRating: real('average_rating').notNull().default(0),
  ratingCount: integer('rating_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const noteFiles = pgTable('note_files', {
  id: serial('id').primaryKey(),
  noteId: integer('note_id')
    .references(() => notes.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  fileDataBase64: text('file_data_base64').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const downloads = pgTable('downloads', {
  id: serial('id').primaryKey(),
  noteId: integer('note_id')
    .references(() => notes.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  downloadedAt: timestamp('downloaded_at').defaultNow().notNull(),
});

export const reviews = pgTable(
  'reviews',
  {
    id: serial('id').primaryKey(),
    noteId: integer('note_id')
      .references(() => notes.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('reviews_note_user_idx').on(table.noteId, table.userId)],
);

export const reports = pgTable('reports', {
  id: serial('id').primaryKey(),
  noteId: integer('note_id')
    .references(() => notes.id, { onDelete: 'cascade' })
    .notNull(),
  reporterId: integer('reporter_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  reason: text('reason').notNull(),
  details: text('details').notNull().default(''),
  status: text('status').notNull().default('Open'),
  adminNote: text('admin_note').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const savedNotes = pgTable(
  'saved_notes',
  {
    id: serial('id').primaryKey(),
    noteId: integer('note_id')
      .references(() => notes.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('saved_notes_note_user_idx').on(table.noteId, table.userId)],
);

export const verificationRequests = pgTable('verification_requests', {
  id: serial('id').primaryKey(),
  noteId: integer('note_id')
    .references(() => notes.id, { onDelete: 'cascade' })
    .notNull(),
  submittedById: integer('submitted_by_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  reviewedById: integer('reviewed_by_id').references(() => profiles.id, {
    onDelete: 'set null',
  }),
  status: text('status').notNull().default('Pending Verification'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  reviewedAt: timestamp('reviewed_at'),
});

export const profilesRelations = relations(profiles, ({ many }) => ({
  uploadedNotes: many(notes),
  downloads: many(downloads),
  reviews: many(reviews),
  savedNotes: many(savedNotes),
}));

export const notesRelations = relations(notes, ({ one, many }) => ({
  uploader: one(profiles, {
    fields: [notes.uploaderId],
    references: [profiles.id],
  }),
  subject: one(subjects, {
    fields: [notes.subjectId],
    references: [subjects.id],
  }),
  file: one(noteFiles, {
    fields: [notes.id],
    references: [noteFiles.noteId],
  }),
  reviews: many(reviews),
  reports: many(reports),
  verificationRequests: many(verificationRequests),
}));
