import { Timestamp } from 'firebase/firestore';

export type UserRole = 'student' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type CourseStatus = 'draft' | 'published' | 'archived';
export type CourseVisibility = 'public' | 'private';
export type EnrollmentSource = 'free' | 'paid' | 'admin';
export type EnrollmentStatus = 'active' | 'revoked';
export type TestStatus = 'draft' | 'published';
export type AttemptStatus = 'in_progress' | 'submitted';
export type MaterialType = 'note' | 'ebook' | 'assignment' | 'worksheet' | 'pyq';
export type LiveClassStatus = 'scheduled' | 'live' | 'completed' | 'cancelled';
export type NotificationType =
  | 'course'
  | 'lecture'
  | 'test'
  | 'live'
  | 'announcement'
  | 'enrollment'
  | 'system';
export type PaymentStatus = 'created' | 'paid' | 'failed' | 'refunded';

export type AppView =
  | 'home'
  | 'courses'
  | 'course-detail'
  | 'my-courses'
  | 'player'
  | 'tests'
  | 'take-test'
  | 'test-result'
  | 'materials'
  | 'live-classes'
  | 'bookmarks'
  | 'notes'
  | 'notifications'
  | 'announcements'
  | 'profile'
  | 'about'
  | 'contact'
  | 'help'
  | 'privacy'
  | 'terms'
  | 'settings'
  | 'admin';

export type AdminSection =
  | 'dashboard'
  | 'courses'
  | 'categories'
  | 'subjects'
  | 'chapters'
  | 'topics'
  | 'lectures'
  | 'students'
  | 'enrollments'
  | 'tests'
  | 'materials'
  | 'live-classes'
  | 'announcements'
  | 'notifications'
  | 'payments'
  | 'reports'
  | 'settings';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  photoURL?: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Course {
  id: string;
  title: string;
  shortDescription?: string;
  fullDescription?: string;
  thumbnailUrl?: string;
  teacherName?: string;
  category?: string;
  language?: string;
  duration?: string;
  price: number;
  originalPrice: number;
  startDate?: string;
  status: CourseStatus;
  visibility: CourseVisibility;
  featured?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Subject {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Chapter {
  id: string;
  courseId: string;
  subjectId: string;
  title: string;
  description?: string;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Topic {
  id: string;
  courseId: string;
  subjectId: string;
  chapterId: string;
  title: string;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Lecture {
  id: string;
  courseId: string;
  subjectId: string;
  chapterId: string;
  topicId?: string;
  title: string;
  description?: string;
  videoUrl: string;
  durationSeconds: number;
  teacherName?: string;
  isFreePreview: boolean;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  courseTitle: string;
  studentName?: string;
  studentEmail?: string;
  source: EnrollmentSource;
  status: EnrollmentStatus;
  amountPaid: number;
  paymentId?: string;
  enrolledAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ExamTest {
  id: string;
  courseId?: string;
  subjectId?: string;
  chapterId?: string;
  title: string;
  description?: string;
  durationMinutes: number;
  totalMarks: number;
  negativeMarking: number;
  questionCount: number;
  startDate?: string;
  endDate?: string;
  status: TestStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TestQuestion {
  id: string;
  testId: string;
  questionText: string;
  options: string[];
  marks: number;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TestAnswerKey {
  id: string;
  testId: string;
  correctIndex: number;
  explanation?: string;
  updatedAt?: Timestamp;
}

export interface TestAttempt {
  id: string;
  testId: string;
  testTitle: string;
  courseId?: string;
  userId: string;
  studentName?: string;
  answers?: Record<string, number>;
  markedForReview?: string[];
  status: AttemptStatus;
  score?: number;
  totalMarks: number;
  correctCount?: number;
  incorrectCount?: number;
  skippedCount?: number;
  accuracy?: number;
  startedAt?: Timestamp;
  submittedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudyMaterial {
  id: string;
  courseId?: string;
  subjectId?: string;
  chapterId?: string;
  title: string;
  description?: string;
  materialType: MaterialType;
  fileUrl: string;
  fileName?: string;
  isFree: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LiveClass {
  id: string;
  courseId?: string;
  subjectId?: string;
  title: string;
  teacherName: string;
  scheduledDate: string;
  scheduledTime: string;
  streamUrl?: string;
  status: LiveClassStatus;
  description?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  courseId?: string;
  priority: 'normal' | 'important';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  courseId: string;
  courseTitle?: string;
  amount: number;
  currency: string;
  orderId?: string;
  paymentRef?: string;
  status: PaymentStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Bookmark {
  id: string;
  userId: string;
  itemType: 'lecture' | 'material' | 'course';
  itemId: string;
  title: string;
  courseId?: string;
  subtitle?: string;
  createdAt?: Timestamp;
}

export interface StudentProgress {
  id: string;
  userId: string;
  courseId: string;
  lectureId: string;
  watchedSeconds: number;
  durationSeconds: number;
  completed: boolean;
  updatedAt?: Timestamp;
}

export interface PersonalNote {
  id: string;
  userId: string;
  courseId?: string;
  lectureId?: string;
  title: string;
  content: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AppSettings {
  appName: string;
  tagline: string;
  developerName: string;
  supportEmail?: string;
  supportPhone?: string;
  websiteUrl?: string;
  youtubeUrl?: string;
  telegramUrl?: string;
  instagramUrl?: string;
  maintenanceMode: boolean;
  updatedAt?: Timestamp;
}

export const BRAND_ASSETS = {
  icon: '/src/assets/images/edumaster_app_icon_1797904690957.jpg',
  welcomeHero: '/src/assets/images/edumaster_welcome_hero_1797904691698.jpg',
  emptyCatalog: '/src/assets/images/edumaster_empty_catalog_1797904691127.jpg',
} as const;

export const APP_IDENTITY = {
  name: 'EDU MASTER',
  tagline: 'LEARN. PRACTICE. SUCCEED.',
  developer: 'Kaushik',
  developerCredit: 'Made by Kaushik',
  packageName: 'com.kaushik.edumaster',
  bootstrapAdminEmail: 'khedangorai70@gmail.com',
} as const;
