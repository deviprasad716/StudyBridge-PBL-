export type UserRole = 'student' | 'admin';

export type VerificationStatus = 'Verified' | 'Pending Verification' | 'Rejected';

export type FileType = 'Lecture Notes' | 'Question Paper' | 'Assignment' | 'Reference Material';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  department: string;
  semester: number;
  college: string;
  bio: string;
  avatarUrl: string;
  isActive: boolean;
}

export interface SubjectItem {
  id: number;
  code: string;
  name: string;
  department: string;
  semester: number;
  description: string;
}

export interface NoteItem {
  id: number;
  title: string;
  description: string;
  department: string;
  semester: number;
  subjectId: number | null;
  subjectName: string;
  module: string;
  academicYear: string;
  fileType: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploaderId: number;
  uploaderName: string;
  verificationStatus: VerificationStatus;
  rejectionReason: string;
  isSample: boolean;
  downloadCount: number;
  averageRating: number;
  ratingCount: number;
  createdAt: string;
  updatedAt: string;
  isSaved?: boolean;
}

export interface NoteReview {
  id: number;
  rating: number;
  comment: string;
  createdAt: string;
  userId: number;
  reviewerName: string;
  reviewerDepartment: string;
}

export interface PlatformStats {
  totalStudents: number;
  totalNotes: number;
  verifiedResources: number;
  totalDownloads: number;
  departments: { department: string; count: number }[];
}

export interface AdminReportItem {
  id: number;
  noteId: number;
  reason: string;
  details: string;
  status: 'Open' | 'Reviewed' | 'Resolved' | 'Dismissed';
  adminNote: string;
  createdAt: string;
  noteTitle: string;
  noteStatus: string;
  noteSubject: string;
  reporterName: string;
  reporterEmail: string;
}

export interface AdminUserItem extends UserProfile {
  createdAt: string;
  uploadCount: number;
}
