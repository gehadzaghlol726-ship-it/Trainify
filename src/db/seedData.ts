import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { COURSES_DATA } from '../data/courses';
import { db } from '../lib/firebase';
import {
  AttendanceRecord,
  CertificateRecord,
  CommitteeMemberRecord,
  CommitteeTaskRecord,
  CoursePrivateRecord,
  CourseRecord,
  EnrollmentRecord,
  MemberEvaluationRecord,
} from '../types/database';
import { handleFirestoreError, OperationType } from './firestoreErrors';

export const SEED_COMMITTEE_MEMBERS: Omit<CommitteeMemberRecord, 'createdAt'>[] = [
  // الإدارة العليا (Admin)
  {
    id: 'admin-abdelrahman',
    fullName: 'م/ عبدالرحمن محمود',
    email: 'abdelrahman.mahmoud@trainify.committee',
    role: 'admin',
    roleTitle: 'رئيس لجنة التدريب والتطوير',
    department: 'الإدارة العليا',
    isActive: true,
  },
  {
    id: 'admin-rana',
    fullName: 'م/ رنا وليد',
    email: 'rana.walid@trainify.committee',
    role: 'admin',
    roleTitle: 'نائب رئيس اللجنة',
    department: 'الإدارة العليا',
    isActive: true,
  },
  {
    id: 'admin-amira',
    fullName: 'م/ أميرة ممدوح',
    email: 'amira.mamdouh@trainify.committee',
    role: 'admin',
    roleTitle: 'مساعد رئيس اللجنة',
    department: 'الإدارة العليا',
    isActive: true,
  },
  {
    id: 'admin-gehad',
    fullName: 'م/ جهاد زغلول',
    email: 'gehadzaghlol726@gmail.com',
    role: 'admin',
    roleTitle: 'مساعد رئيس اللجنة ومحاضر Front-End',
    department: 'الإدارة العليا والتدريب',
    isActive: true,
  },

  // المحاضرون (Instructors)
  {
    id: 'inst-nesma',
    fullName: 'م/ نسمة أشرف',
    email: 'nesma.ashraf@trainify.committee',
    role: 'instructor',
    roleTitle: 'محاضرة Front-End Development',
    department: 'المسارات التكنولوجية',
    isActive: true,
  },
  {
    id: 'inst-gehad-sayed',
    fullName: 'م/ جهاد سيد',
    email: 'gehad.sayed@trainify.committee',
    role: 'instructor',
    roleTitle: 'محاضر ميكانيكا السيارات',
    department: 'المسارات الهندسية',
    isActive: true,
  },
  {
    id: 'inst-asmaa',
    fullName: 'م/ أسماء جمال',
    email: 'asmaa.gamal@trainify.committee',
    role: 'instructor',
    roleTitle: 'محاضرة أساسيات الإلكترونيات والأردوينو',
    department: 'المسارات الهندسية',
    isActive: true,
  },
  {
    id: 'inst-karim',
    fullName: 'م/ كريم مصطفى',
    email: 'karim.mostafa@trainify.committee',
    role: 'instructor',
    roleTitle: 'محاضر أساسيات الإلكترونيات والأردوينو',
    department: 'المسارات الهندسية',
    isActive: true,
  },
  {
    id: 'inst-mohamed-saeed',
    fullName: 'م/ محمد سعيد',
    email: 'mohamed.saeed@trainify.committee',
    role: 'instructor',
    roleTitle: 'محاضر ICDL',
    department: 'المهارات الرقمية',
    isActive: true,
  },
  {
    id: 'inst-mina',
    fullName: 'د/ مينا ماهر',
    email: 'mina.maher@trainify.committee',
    role: 'instructor',
    roleTitle: 'محاضر AI Basics',
    department: 'المسارات التكنولوجية',
    isActive: true,
  },
  {
    id: 'inst-khadija',
    fullName: 'د/ خديجة أشرف',
    email: 'khadija.ashraf@trainify.committee',
    role: 'instructor',
    roleTitle: 'محاضرة AI Basics',
    department: 'المسارات التكنولوجية',
    isActive: true,
  },
  {
    id: 'inst-manar',
    fullName: 'م/ منار جمعة',
    email: 'manar.gomaa@trainify.committee',
    role: 'instructor',
    roleTitle: 'محاضرة الكلاسيك كنترول',
    department: 'المسارات الهندسية',
    isActive: true,
  },
  {
    id: 'inst-samah',
    fullName: 'د/ سماح حنفي',
    email: 'samah.hanafy@trainify.committee',
    role: 'instructor',
    roleTitle: 'محاضرة الكلاسيك كنترول',
    department: 'المسارات الهندسية',
    isActive: true,
  },
  {
    id: 'inst-adel',
    fullName: 'م/ عادل محمود',
    email: 'adel.mahmoud@trainify.committee',
    role: 'instructor',
    roleTitle: 'محاضر وعضو لجنة التدريب والتطوير',
    department: 'المسارات الهندسية والتقنية',
    isActive: true,
  },
  {
    id: 'inst-donia',
    fullName: 'م/ دنيا صبري',
    email: 'donia.sabry@trainify.committee',
    role: 'instructor',
    roleTitle: 'محاضرة وعضو لجنة التدريب والتطوير',
    department: 'المسارات الهندسية والتقنية',
    isActive: true,
  },

  // خدمة العملاء (Customer Support)
  {
    id: 'support-elmasry',
    fullName: 'م/ محمد المصري',
    email: 'mohamed.elmasry@trainify.committee',
    role: 'support',
    roleTitle: 'مسؤول خدمة العملاء ومتابعة الجروبات',
    department: 'خدمة العملاء',
    isActive: true,
  },
  {
    id: 'support-karem',
    fullName: 'م/ محمد كارم',
    email: 'mohamed.karem@trainify.committee',
    role: 'support',
    roleTitle: 'مسؤول خدمة العملاء ومتابعة الجروبات',
    department: 'خدمة العملاء',
    isActive: true,
  },

  // السلامة والصحة المهنية (HSE)
  {
    id: 'hse-saber',
    fullName: 'م/ محمد صابر',
    email: 'mohamed.saber@trainify.committee',
    role: 'hse',
    roleTitle: 'مسؤول السلامة والصحة المهنية (HSE)',
    department: 'السلامة والصحة المهنية',
    isActive: true,
  },
];

const COURSE_METADATA_MAP: Record<
  string,
  {
    totalLectures: number;
    completedLectures: number;
    remainingLectures: number;
    instructorIds: string[];
  }
> = {
  frontend: {
    totalLectures: 12,
    completedLectures: 0,
    remainingLectures: 12,
    instructorIds: ['admin-gehad', 'inst-nesma'],
  },
  'car-mechanics': {
    totalLectures: 8,
    completedLectures: 6,
    remainingLectures: 2,
    instructorIds: ['inst-gehad-sayed'],
  },
  'electronics-arduino': {
    totalLectures: 10,
    completedLectures: 6,
    remainingLectures: 4,
    instructorIds: ['inst-asmaa', 'inst-karim'],
  },
  icdl: {
    totalLectures: 9,
    completedLectures: 0,
    remainingLectures: 9,
    instructorIds: ['inst-mohamed-saeed'],
  },
  'ai-basics': {
    totalLectures: 8,
    completedLectures: 2,
    remainingLectures: 6,
    instructorIds: ['inst-mina', 'inst-khadija'],
  },
  'classic-control': {
    totalLectures: 8,
    completedLectures: 3,
    remainingLectures: 5,
    instructorIds: ['inst-manar', 'inst-samah'],
  },
  'hse-workshop': {
    totalLectures: 1,
    completedLectures: 0,
    remainingLectures: 1,
    instructorIds: ['hse-saber'],
  },
};

export const SEED_COURSE_RECORDS: Omit<CourseRecord, 'createdAt' | 'updatedAt'>[] =
  COURSES_DATA.map((course) => {
    const meta = COURSE_METADATA_MAP[course.id] ?? {
      totalLectures: 8,
      completedLectures: 0,
      remainingLectures: 8,
      instructorIds: [],
    };

    return {
      ...course,
      ...meta,
      isActive: true,
    };
  });

export const SEED_COURSE_PRIVATE_RECORDS: Omit<CoursePrivateRecord, 'updatedAt'>[] = [
  {
    courseId: 'frontend',
    whatsappGroupLink: 'https://chat.whatsapp.com/trainify-frontend-batch',
    internalNotes: 'مجموعة الدفعة الجديدة — الإضافة عبر م/ محمد المصري أو م/ محمد كارم بعد القبول.',
  },
  {
    courseId: 'car-mechanics',
    whatsappGroupLink: 'https://chat.whatsapp.com/trainify-car-mechanics-batch',
    internalNotes: 'متبقي محاضرتان للدفعة الحالية.',
  },
  {
    courseId: 'electronics-arduino',
    whatsappGroupLink: 'https://chat.whatsapp.com/trainify-arduino-batch',
    internalNotes: 'متبقي 4 محاضرات للدفعة الحالية.',
  },
  {
    courseId: 'icdl',
    whatsappGroupLink: 'https://chat.whatsapp.com/trainify-icdl-batch',
    internalNotes: 'كورس مسائي لمدة 3 أسابيع — متاح للتسجيل.',
  },
  {
    courseId: 'ai-basics',
    whatsappGroupLink: 'https://chat.whatsapp.com/trainify-ai-basics-batch',
    internalNotes: 'تم شرح محاضرتين من الدفعة الحالية.',
  },
  {
    courseId: 'classic-control',
    whatsappGroupLink: 'https://chat.whatsapp.com/trainify-classic-control-batch',
    internalNotes: 'تم شرح 3 محاضرات من الدفعة الحالية.',
  },
  {
    courseId: 'hse-workshop',
    whatsappGroupLink: 'https://chat.whatsapp.com/trainify-hse-workshop',
    internalNotes: 'ورشة السلامة والصحة المهنية — قيد التجهيز مع م/ محمد صابر.',
  },
];

export const SEED_SAMPLE_ENROLLMENTS: EnrollmentRecord[] = [];

export const SEED_SAMPLE_ATTENDANCE: AttendanceRecord[] = [];

export const SEED_SAMPLE_CERTIFICATES: CertificateRecord[] = [];

export const SEED_SAMPLE_TASKS: CommitteeTaskRecord[] = [];

export const SEED_SAMPLE_EVALUATIONS: MemberEvaluationRecord[] = [];

/**
 * Seeds committee_members, courses, and protected course_private records.
 * Callable by an authenticated Admin account once login/admin portal is enabled.
 */
export async function seedInitialDatabase(): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  for (const member of SEED_COMMITTEE_MEMBERS) {
    batch.set(doc(db, 'committee_members', member.id), {
      ...member,
      createdAt: now,
    });
  }

  for (const course of SEED_COURSE_RECORDS) {
    batch.set(doc(db, 'courses', course.id), {
      ...course,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const privateInfo of SEED_COURSE_PRIVATE_RECORDS) {
    batch.set(doc(db, 'course_private', privateInfo.courseId), {
      ...privateInfo,
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_batch');
  }
}
