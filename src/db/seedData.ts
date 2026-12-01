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

export const SEED_SAMPLE_ENROLLMENTS: EnrollmentRecord[] = [
  {
    id: 'std-ahmed-hassan_frontend',
    courseId: 'frontend',
    studentUid: 'std-ahmed-hassan',
    studentName: 'أحمد حسن محمود',
    studentEmail: 'ahmed.hassan@example.com',
    whatsappNumber: '01015482930',
    notes: 'طالب هندسة — الفرقة الثالثة، مهتم ببناء واجهات React.',
    status: 'pending',
    whatsappStatus: 'not_joined',
    createdAt: '2026-11-24T10:15:00.000Z',
    updatedAt: '2026-11-24T10:15:00.000Z',
  },
  {
    id: 'std-mariam-tarek_icdl',
    courseId: 'icdl',
    studentUid: 'std-mariam-tarek',
    studentName: 'مريم طارق عبد الله',
    studentEmail: 'mariam.tarek@example.com',
    whatsappNumber: '01124568901',
    notes: 'كلية العلوم — ترغب في إتقان Excel وتطبيقات الأوفيس.',
    status: 'pending',
    whatsappStatus: 'not_joined',
    createdAt: '2026-11-25T14:30:00.000Z',
    updatedAt: '2026-11-25T14:30:00.000Z',
  },
  {
    id: 'std-youssef-adel_ai-basics',
    courseId: 'ai-basics',
    studentUid: 'std-youssef-adel',
    studentName: 'يوسف عادل إبراهيم',
    studentEmail: 'youssef.adel@example.com',
    whatsappNumber: '01234567892',
    notes: 'حاسبات ومعلومات — مهتم بتوظيف أدوات الذكاء الاصطناعي في المشاريع.',
    status: 'pending',
    whatsappStatus: 'not_joined',
    createdAt: '2026-11-26T09:05:00.000Z',
    updatedAt: '2026-11-26T09:05:00.000Z',
  },
  {
    id: 'std-salma-khaled_frontend',
    courseId: 'frontend',
    studentUid: 'std-salma-khaled',
    studentName: 'سلمى خالد فتحي',
    studentEmail: 'salma.khaled@example.com',
    whatsappNumber: '01098765432',
    status: 'approved',
    reviewedByUid: 'admin-abdelrahman',
    whatsappStatus: 'added_to_group',
    whatsappUpdatedByUid: 'support-elmasry',
    createdAt: '2026-11-20T11:00:00.000Z',
    updatedAt: '2026-11-21T16:20:00.000Z',
  },
  {
    id: 'std-omar-samy_car-mechanics',
    courseId: 'car-mechanics',
    studentUid: 'std-omar-samy',
    studentName: 'عمر سامي مصطفى',
    studentEmail: 'omar.samy@example.com',
    whatsappNumber: '01551234567',
    status: 'approved',
    reviewedByUid: 'admin-rana',
    whatsappStatus: 'link_sent',
    whatsappUpdatedByUid: 'support-karem',
    createdAt: '2026-11-19T08:40:00.000Z',
    updatedAt: '2026-11-22T12:10:00.000Z',
  },
  {
    id: 'std-nour-essam_electronics-arduino',
    courseId: 'electronics-arduino',
    studentUid: 'std-nour-essam',
    studentName: 'نور عصام الدين',
    studentEmail: 'nour.essam@example.com',
    whatsappNumber: '01022334455',
    status: 'approved',
    reviewedByUid: 'admin-gehad',
    whatsappStatus: 'not_joined',
    createdAt: '2026-11-22T15:50:00.000Z',
    updatedAt: '2026-11-23T10:00:00.000Z',
  },
  {
    id: 'std-karim-nabil_classic-control',
    courseId: 'classic-control',
    studentUid: 'std-karim-nabil',
    studentName: 'كريم نبيل رمضان',
    studentEmail: 'karim.nabil@example.com',
    whatsappNumber: '01145678903',
    status: 'approved',
    reviewedByUid: 'admin-amira',
    whatsappStatus: 'added_to_group',
    whatsappUpdatedByUid: 'support-elmasry',
    createdAt: '2026-11-18T13:25:00.000Z',
    updatedAt: '2026-11-19T09:30:00.000Z',
  },
  {
    id: 'std-habiba-wael_hse-workshop',
    courseId: 'hse-workshop',
    studentUid: 'std-habiba-wael',
    studentName: 'حبيبة وائل سعيد',
    studentEmail: 'habiba.wael@example.com',
    whatsappNumber: '01066778899',
    notes: 'مهتمة بإجراءات السلامة المهنية داخل المعامل.',
    status: 'pending',
    whatsappStatus: 'not_joined',
    createdAt: '2026-11-26T11:45:00.000Z',
    updatedAt: '2026-11-26T11:45:00.000Z',
  },
  {
    id: 'std-marwan-hany_frontend',
    courseId: 'frontend',
    studentUid: 'std-marwan-hany',
    studentName: 'مروان هاني علي',
    studentEmail: 'marwan.hany@example.com',
    whatsappNumber: '01033445566',
    status: 'approved',
    reviewedByUid: 'admin-gehad',
    whatsappStatus: 'added_to_group',
    whatsappUpdatedByUid: 'support-elmasry',
    createdAt: '2026-11-19T12:15:00.000Z',
    updatedAt: '2026-11-20T14:00:00.000Z',
  },
  {
    id: 'std-hagar-mostafa_car-mechanics',
    courseId: 'car-mechanics',
    studentUid: 'std-hagar-mostafa',
    studentName: 'هاجر مصطفى كامل',
    studentEmail: 'hagar.mostafa@example.com',
    whatsappNumber: '01277889900',
    status: 'approved',
    reviewedByUid: 'admin-rana',
    whatsappStatus: 'added_to_group',
    whatsappUpdatedByUid: 'support-karem',
    createdAt: '2026-11-18T10:00:00.000Z',
    updatedAt: '2026-11-19T11:30:00.000Z',
  },
];

export const SEED_SAMPLE_ATTENDANCE: AttendanceRecord[] = [
  // Car Mechanics (Sessions 1 & 2)
  {
    id: 'car-mechanics_1_std-omar-samy',
    courseId: 'car-mechanics',
    studentUid: 'std-omar-samy',
    sessionNumber: 1,
    sessionDate: '2026-11-17',
    status: 'present',
    recordedByUid: 'inst-gehad-sayed',
    createdAt: '2026-11-17T17:00:00.000Z',
  },
  {
    id: 'car-mechanics_1_std-hagar-mostafa',
    courseId: 'car-mechanics',
    studentUid: 'std-hagar-mostafa',
    sessionNumber: 1,
    sessionDate: '2026-11-17',
    status: 'present',
    recordedByUid: 'inst-gehad-sayed',
    createdAt: '2026-11-17T17:00:00.000Z',
  },
  {
    id: 'car-mechanics_2_std-omar-samy',
    courseId: 'car-mechanics',
    studentUid: 'std-omar-samy',
    sessionNumber: 2,
    sessionDate: '2026-11-21',
    status: 'absent',
    recordedByUid: 'inst-gehad-sayed',
    createdAt: '2026-11-21T17:00:00.000Z',
  },
  {
    id: 'car-mechanics_2_std-hagar-mostafa',
    courseId: 'car-mechanics',
    studentUid: 'std-hagar-mostafa',
    sessionNumber: 2,
    sessionDate: '2026-11-21',
    status: 'present',
    recordedByUid: 'inst-gehad-sayed',
    createdAt: '2026-11-21T17:00:00.000Z',
  },

  // Electronics & Arduino (Sessions 1 & 2)
  {
    id: 'electronics-arduino_1_std-nour-essam',
    courseId: 'electronics-arduino',
    studentUid: 'std-nour-essam',
    sessionNumber: 1,
    sessionDate: '2026-11-19',
    status: 'present',
    recordedByUid: 'inst-asmaa',
    createdAt: '2026-11-19T18:30:00.000Z',
  },
  {
    id: 'electronics-arduino_2_std-nour-essam',
    courseId: 'electronics-arduino',
    studentUid: 'std-nour-essam',
    sessionNumber: 2,
    sessionDate: '2026-11-23',
    status: 'excused',
    recordedByUid: 'inst-karim',
    createdAt: '2026-11-23T18:30:00.000Z',
  },

  // Classic Control (Sessions 1 & 2)
  {
    id: 'classic-control_1_std-karim-nabil',
    courseId: 'classic-control',
    studentUid: 'std-karim-nabil',
    sessionNumber: 1,
    sessionDate: '2026-11-16',
    status: 'present',
    recordedByUid: 'inst-manar',
    createdAt: '2026-11-16T19:00:00.000Z',
  },
  {
    id: 'classic-control_2_std-karim-nabil',
    courseId: 'classic-control',
    studentUid: 'std-karim-nabil',
    sessionNumber: 2,
    sessionDate: '2026-11-20',
    status: 'present',
    recordedByUid: 'inst-samah',
    createdAt: '2026-11-20T19:00:00.000Z',
  },
];

export const SEED_SAMPLE_CERTIFICATES: CertificateRecord[] = [
  {
    id: 'std-karim-nabil_classic-control',
    courseId: 'classic-control',
    studentUid: 'std-karim-nabil',
    studentName: 'كريم نبيل رمضان',
    studentEmail: 'karim.nabil@example.com',
    certificateCode: 'TRN-2026-CC101',
    fileUrl: 'official://certificate/TRN-2026-CC101',
    gradeNote: 'اجتياز متميز — التزام كامل بالحضور والتطبيق العملي',
    issuedByUid: 'admin-abdelrahman',
    issuedByName: 'م/ عبدالرحمن محمود',
    issuedAt: '2026-11-24T15:00:00.000Z',
    createdAt: '2026-11-24T15:00:00.000Z',
  },
  {
    id: 'std-hagar-mostafa_car-mechanics',
    courseId: 'car-mechanics',
    studentUid: 'std-hagar-mostafa',
    studentName: 'هاجر مصطفى كامل',
    studentEmail: 'hagar.mostafa@example.com',
    certificateCode: 'TRN-2026-CM204',
    fileUrl: 'official://certificate/TRN-2026-CM204',
    gradeNote: 'اجتياز بتقدير امتياز',
    issuedByUid: 'admin-rana',
    issuedByName: 'م/ رنا وليد',
    issuedAt: '2026-11-25T13:30:00.000Z',
    createdAt: '2026-11-25T13:30:00.000Z',
  },
];

export const SEED_SAMPLE_TASKS: CommitteeTaskRecord[] = [
  {
    id: 'task-whatsapp-frontend',
    title: 'إضافة الطلاب المقبولين إلى جروب Front-End Development',
    description: 'مراجعة قائمة المقبولين وإرسال رابط جروب الدفعة الجديدة والتأكد من انضمام الجميع.',
    assignedToUid: 'support-elmasry',
    createdByUid: 'admin-abdelrahman',
    courseId: 'frontend',
    priority: 'high',
    status: 'in_progress',
    dueDate: '2026-12-03',
    createdAt: '2026-11-28T10:00:00.000Z',
    updatedAt: '2026-11-29T14:20:00.000Z',
  },
  {
    id: 'task-whatsapp-arduino',
    title: 'متابعة تفاعل جروب أساسيات الإلكترونيات والأردوينو',
    description: 'حصر الطلاب الذين لم ينضموا للجروب والتواصل معهم عبر الواتساب.',
    assignedToUid: 'support-karem',
    createdByUid: 'admin-rana',
    courseId: 'electronics-arduino',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-12-04',
    createdAt: '2026-11-29T09:15:00.000Z',
    updatedAt: '2026-11-29T09:15:00.000Z',
  },
  {
    id: 'task-syllabus-frontend',
    title: 'تجهيز الخطة العملية لمشروع React التطبيقي',
    description: 'رفع ملف متطلبات المشروع النهائي وتوزيع الفرق التدريبية قبل المحاضرة الرابعة.',
    assignedToUid: 'inst-nesma',
    createdByUid: 'admin-gehad',
    courseId: 'frontend',
    priority: 'high',
    status: 'in_progress',
    dueDate: '2026-12-05',
    createdAt: '2026-11-27T11:30:00.000Z',
    updatedAt: '2026-11-30T16:00:00.000Z',
  },
  {
    id: 'task-workshop-mechanics-eval',
    title: 'تقييم المشروعات العملية لورشة ميكانيكا السيارات',
    description: 'تسليم كشف التقييم النهائي تمهيداً لاعتماد الشهادات المتبقية.',
    assignedToUid: 'inst-gehad-sayed',
    createdByUid: 'admin-amira',
    courseId: 'car-mechanics',
    priority: 'medium',
    status: 'done',
    dueDate: '2026-11-26',
    createdAt: '2026-11-21T08:00:00.000Z',
    updatedAt: '2026-11-26T18:00:00.000Z',
  },
  {
    id: 'task-hse-checklist',
    title: 'إعداد دليل اشتراطات السلامة والصحة المهنية للمعامل',
    description: 'مراجعة إجراءات السلامة الميدانية لورش الكهرباء والميكانيكا قبل بدء الدفعة القادمة.',
    assignedToUid: 'hse-saber',
    createdByUid: 'admin-abdelrahman',
    courseId: 'hse-workshop',
    priority: 'high',
    status: 'in_progress',
    dueDate: '2026-12-07',
    createdAt: '2026-11-25T12:00:00.000Z',
    updatedAt: '2026-11-30T10:00:00.000Z',
  },
];

export const SEED_SAMPLE_EVALUATIONS: MemberEvaluationRecord[] = [
  {
    id: 'eval-support-elmasry-1',
    memberUid: 'support-elmasry',
    courseId: 'frontend',
    evaluatorUid: 'admin-abdelrahman',
    score: 95,
    notes: 'التزام سريع بمتابعة الطلبات والرد على الطلاب وإضافتهم للجروبات.',
    createdAt: '2026-11-26T14:00:00.000Z',
  },
  {
    id: 'eval-inst-nesma-1',
    memberUid: 'inst-nesma',
    courseId: 'frontend',
    evaluatorUid: 'admin-gehad',
    score: 96,
    notes: 'إعداد ممتاز للمحتوى التفاعلي ومتابعة مستمرة للتطبيقات العملية.',
    createdAt: '2026-11-27T17:00:00.000Z',
  },
  {
    id: 'eval-inst-gehad-sayed-1',
    memberUid: 'inst-gehad-sayed',
    courseId: 'car-mechanics',
    evaluatorUid: 'admin-rana',
    score: 92,
    notes: 'انضباط في مواعيد التدريب الميداني وجودة عالية في الشرح العملي.',
    createdAt: '2026-11-28T13:00:00.000Z',
  },
  {
    id: 'eval-hse-saber-1',
    memberUid: 'hse-saber',
    courseId: 'hse-workshop',
    evaluatorUid: 'admin-amira',
    score: 90,
    notes: 'تجهيز منظم لقواعد السلامة المهنية داخل الورش العملية.',
    createdAt: '2026-11-29T15:30:00.000Z',
  },
];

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
