export const DEPARTMENTS = ['CSE', 'AIML', 'ISE', 'ECE', 'ME', 'CV'] as const;

export const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export const MODULES = [
  'Module 1',
  'Module 2',
  'Module 3',
  'Module 4',
  'Module 5',
  'Full Syllabus',
  'Question Bank',
] as const;

export const ACADEMIC_YEARS = ['2025-26', '2024-25', '2023-24', '2022-23'] as const;

export const FILE_TYPES = [
  'Lecture Notes',
  'Question Paper',
  'Assignment',
  'Reference Material',
] as const;

export const REPORT_REASONS = [
  'Incorrect Notes',
  'Duplicate File',
  'Irrelevant or Low Quality',
  'Copyright / Inappropriate',
] as const;

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatDateShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
