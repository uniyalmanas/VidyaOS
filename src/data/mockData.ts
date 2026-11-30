import {
  Organization,
  User,
  Student,
  Teacher,
  Batch,
  AttendanceRecord,
  FeeInvoice,
  Exam,
  ExamResult,
  Assignment,
  StudyMaterial,
  TimetableSlot,
  Announcement,
  SubscriptionPlan,
  AuditLogEntry,
  Inquiry,
  LeaveRequest,
  TeacherAttendance,
  SalarySlip,
  Expense,
  SyllabusTopic,
  PtmEvent,
  PtmSlot,
  IssuedDocument,
  RazorpayPaymentLink
} from '../types';
import { getIndiaDateString } from '../lib/date';
import { generatePtmSlots } from '../lib/ptm';
import { currentYearMonth } from '../lib/messagingUtils';

/**
 * LEGACY org-tier metadata — NOT the pricing surface.
 * The public model is "free software, paid cloud": every surface that displays
 * prices reads `FREE_ENTITLEMENTS` + `CLOUD_SKUS` (lib/entitlements). These ids
 * ('starter'|'growth'|'pro') still back `Organization.planId` as a soft tier
 * label, so prices are zeroed to avoid ever rendering stale ₹s.
 */
export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'starter',
    name: 'Core · Starter (Free)',
    priceMonthly: 0,
    priceYearly: 0,
    maxStudents: 150,
    maxBranches: 2,
    popular: false,
    description: 'Free-forever core ERP for single-subject teachers & small neighborhood coaching centers.',
    features: [
      'Up to 150 Students',
      '2 Center Branches',
      'Mobile Attendance Register',
      'UPI & Cash Fee Tracker',
      'Parent Portal & WhatsApp Alerts',
      'Digital Fee Receipts',
      'Basic Performance Cards'
    ]
  },
  {
    id: 'growth',
    name: 'Core · Growth (Free)',
    priceMonthly: 0,
    priceYearly: 0,
    maxStudents: 150,
    maxBranches: 2,
    popular: true,
    description: 'Free-forever core ERP for established coaching institutes with multiple batches & teachers.',
    features: [
      'Up to 150 Students',
      'Up to 2 Center Branches',
      'Unlimited Teachers & Staff',
      'Batch Scheduling & Clash Detector',
      'Automated WhatsApp Fee Reminders',
      'Rank & Percentile Exam Analytics',
      'Study Notes & Assignment Vault',
      'Priority Phone Support'
    ]
  },
  {
    id: 'pro',
    name: 'Cloud Pro (Meters)',
    priceMonthly: 1999,
    priceYearly: 23988,
    maxStudents: 150,
    maxBranches: 2,
    popular: false,
    description: 'Every cloud meter (storage, messaging, brand, app, video, AI) at a bundle discount.',
    features: [
      'Extra Media Storage',
      'Automated WhatsApp/SMS/Email',
      'Custom Institute Brand & Logo Receipts',
      'Branded Android App',
      'Hosted Video & Live Replays',
      'AI Credits (doubt solve, quiz gen)'
    ]
  }
];

export const MOCK_ORGANIZATIONS: Organization[] = [
  {
    id: 'org-apex',
    name: 'Apex Coaching Academy',
    slug: 'apex-academy',
    tagline: 'Excellence in CBSE & JEE/NEET Foundations',
    logoText: 'APEX',
    ownerName: 'Er. Manoj Verma',
    phone: '+91 98971 23456',
    email: 'admin@apexacademy.in',
    address: 'Plot 42, Rajpur Road, Near Clock Tower',
    city: 'Dehradun',
    state: 'Uttarakhand',
    gstin: '05AAAAA0000A1Z5',
    upiId: 'apexacademy@icici',
    upiMerchantName: 'APEX COACHING ACADEMY',
    planId: 'growth',
    subscriptionStatus: 'active',
    trialEndsAt: '2026-11-01',
    currentCycleEnd: '2026-10-31',
    createdAt: '2025-04-10',
    maxStudents: 300,
    maxBranches: 2,
    entitlements: { messagingCredits: 50 },
    usage: {
      mediaBytes: 262144000, // 250 MB of the 1 GB free quota
      messagesSent: 12,
      videoMinutes: 0,
      aiCreditsUsed: 0,
      updatedAt: '2026-10-08T11:00:00.000Z',
      messagesThisMonth: { yearMonth: currentYearMonth(), count: 12 }
    },
    branches: [
      {
        id: 'branch-rajpur',
        orgId: 'org-apex',
        name: 'Rajpur Road (Main Campus)',
        city: 'Dehradun',
        address: 'Plot 42, Rajpur Road, Dehradun',
        phone: '+91 98971 23456',
        isMain: true
      },
      {
        id: 'branch-haridwar',
        orgId: 'org-apex',
        name: 'Haridwar By-Pass Branch',
        city: 'Dehradun',
        address: 'Shop 12-14, Shivalik Tower, Haridwar By-Pass',
        phone: '+91 98971 88990',
        isMain: false
      }
    ]
  },
  {
    id: 'org-toppers',
    name: 'Toppers NEET & Science Hub',
    slug: 'toppers-hub',
    tagline: 'Building Future Doctors & Engineers',
    logoText: 'TOPPERS',
    ownerName: 'Dr. Sunita Rawat',
    phone: '+91 98370 54321',
    email: 'contact@toppersscience.com',
    address: 'Opposite DAV PG College, Karanpur',
    city: 'Dehradun',
    state: 'Uttarakhand',
    gstin: '05BBBBB1111B1Z2',
    upiId: 'toppersscience@okhdfcbank',
    upiMerchantName: 'TOPPERS NEET & SCIENCE HUB',
    planId: 'pro',
    subscriptionStatus: 'active',
    trialEndsAt: '2026-12-15',
    currentCycleEnd: '2026-11-15',
    createdAt: '2024-09-01',
    maxStudents: 1000,
    maxBranches: 5,
    branches: [
      {
        id: 'branch-karanpur',
        orgId: 'org-toppers',
        name: 'Karanpur Main Institute',
        city: 'Dehradun',
        address: 'Opposite DAV PG College, Karanpur',
        phone: '+91 98370 54321',
        isMain: true
      }
    ]
  },
  {
    id: 'org-bright',
    name: 'BrightSparks Junior Math Lab',
    slug: 'bright-sparks',
    tagline: 'Conceptual Mathematics for Classes 6 to 10',
    logoText: 'BRIGHT',
    ownerName: 'Alok Gupta',
    phone: '+91 94120 77654',
    email: 'alok@brightsparksmath.com',
    address: 'Near Gandhi Park, Ballupur',
    city: 'Dehradun',
    state: 'Uttarakhand',
    upiId: 'brightsparks@upi',
    upiMerchantName: 'BRIGHT SPARKS MATH LAB',
    planId: 'starter',
    subscriptionStatus: 'active',
    trialEndsAt: '2026-10-25',
    currentCycleEnd: '2026-10-25',
    createdAt: '2026-01-15',
    maxStudents: 100,
    maxBranches: 1,
    branches: [
      {
        id: 'branch-ballupur',
        orgId: 'org-bright',
        name: 'Ballupur Center',
        city: 'Dehradun',
        address: 'Near Gandhi Park, Ballupur',
        phone: '+91 94120 77654',
        isMain: true
      }
    ]
  }
];

export const MOCK_USERS: User[] = [
  // Platform Owner
  {
    id: 'user-platform-owner',
    orgId: 'system',
    role: 'PLATFORM_OWNER',
    name: 'Kunal Singhal (SaaS Architect)',
    phone: '+91 99999 11223',
    email: 'kunal@vidyaos.in',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
  },
  // Apex Academy Admin
  {
    id: 'user-apex-admin',
    orgId: 'org-apex',
    role: 'CENTER_ADMIN',
    name: 'Er. Manoj Verma',
    phone: '+91 98971 23456',
    email: 'admin@apexacademy.in',
    branchId: 'branch-rajpur',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'
  },
  // Apex Front Desk Staff
  {
    id: 'user-apex-staff',
    orgId: 'org-apex',
    role: 'STAFF',
    name: 'Pooja Verma',
    phone: '+91 98765 43299',
    email: 'staff@apexacademy.in',
    branchId: 'branch-rajpur',
    avatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80'
  },
  // Apex Teachers
  {
    id: 'user-teacher-sharma',
    integerId: 1,
    orgId: 'org-apex',
    role: 'TEACHER',
    name: 'Prof. Anjali Sharma',
    phone: '+91 97600 33445',
    email: 'anjali@apexacademy.in',
    branchId: 'branch-rajpur',
    subjects: ['Mathematics', 'Quantitative Aptitude'],
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 'user-teacher-negi',
    integerId: 2,
    orgId: 'org-apex',
    role: 'TEACHER',
    name: 'Dr. Rohit Negi',
    phone: '+91 94111 66554',
    email: 'rohitnegi@apexacademy.in',
    branchId: 'branch-rajpur',
    subjects: ['Physics', 'Science'],
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80'
  },
  // Parent (Rajesh Sharma with 2 children: Rahul Class 10 and Priya Class 8)
  {
    id: 'user-parent-rajesh',
    orgId: 'org-apex',
    role: 'PARENT',
    name: 'Rajesh Sharma',
    phone: '+91 98371 99887',
    email: 'rajesh.sharma.parent@gmail.com',
    branchId: 'branch-rajpur',
    linkedStudentIds: ['stud-rahul-10', 'stud-priya-8'],
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80'
  },
  // Parent 2 (Sunita Bhatt - Mother of Ankit Bhatt)
  {
    id: 'user-parent-sunita',
    orgId: 'org-apex',
    role: 'PARENT',
    name: 'Sunita Bhatt',
    phone: '+91 98970 44332',
    email: 'sunita.bhatt@gmail.com',
    branchId: 'branch-rajpur',
    linkedStudentIds: ['stud-ankit-12'],
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80'
  },
  // Student: Rahul Sharma
  {
    id: 'user-stud-rahul',
    integerId: 1,
    orgId: 'org-apex',
    role: 'STUDENT',
    name: 'Rahul Sharma',
    phone: '+91 98371 99880',
    email: 'rahul.s@student.apex.in',
    branchId: 'branch-rajpur',
    avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80'
  }
];

export const MOCK_TEACHERS: Teacher[] = [
  {
    id: 'teach-anjali',
    integerId: 1,
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    userId: 'user-teacher-sharma',
    name: 'Prof. Anjali Sharma',
    phone: '+91 97600 33445',
    email: 'anjali@apexacademy.in',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    qualification: 'M.Sc. Mathematics (Gold Medalist), B.Ed',
    subjects: ['Class 10 Mathematics', 'Class 12 Applied Math', 'JEE Foundation Math'],
    assignedBatchIds: ['batch-c10-math', 'batch-jee-math'],
    joiningDate: '2023-04-01',
    status: 'active'
  },
  {
    id: 'teach-rohit',
    integerId: 2,
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    userId: 'user-teacher-negi',
    name: 'Dr. Rohit Negi',
    phone: '+91 94111 66554',
    email: 'rohitnegi@apexacademy.in',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    qualification: 'Ph.D. Physics (IIT Roorkee)',
    subjects: ['Class 10 Science (Physics)', 'Class 12 Physics (JEE/NEET)'],
    assignedBatchIds: ['batch-c10-sci', 'batch-c12-phy'],
    joiningDate: '2022-07-15',
    status: 'active'
  },
  {
    id: 'teach-priyanka',
    integerId: 3,
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    userId: 'user-teacher-priyanka',
    name: 'Ms. Priyanka Dobhal',
    phone: '+91 98112 33441',
    email: 'priyanka@apexacademy.in',
    avatar: 'https://images.unsplash.com/photo-1580894732444-8ecded7900cd?w=150&auto=format&fit=crop&q=80',
    qualification: 'M.Sc. Chemistry, CSIR-NET',
    subjects: ['Class 10 Science (Chemistry)', 'Class 12 Chemistry'],
    assignedBatchIds: ['batch-c10-sci'],
    joiningDate: '2024-03-01',
    status: 'active'
  }
];

export const MOCK_STUDENTS: Student[] = [
  {
    id: 'stud-rahul-10',
    integerId: 1,
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    enrollmentNo: 'APEX/2026/042',
    rollNo: '1',
    name: 'Rahul Sharma',
    gender: 'Male',
    classGrade: 'Class 10',
    board: 'CBSE',
    schoolName: 'St. Joseph Academy, Dehradun',
    dateOfBirth: '2011-05-14',
    admissionDate: '2025-04-05',
    phone: '+91 98371 99887',
    email: 'rahul.sharma@gmail.com',
    address: 'B-14, Dalanwala, Dehradun',
    avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
    batchIds: ['batch-c10-math', 'batch-c10-sci'],
    guardian: {
      fatherName: 'Rajesh Sharma',
      fatherPhone: '+91 98371 99887',
      motherName: 'Priya Sharma',
      motherPhone: '+91 98371 99888',
      parentUserId: 'user-parent-rajesh'
    },
    status: 'active'
  },
  {
    id: 'stud-priya-8',
    integerId: 2,
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    enrollmentNo: 'APEX/2026/098',
    rollNo: '2',
    name: 'Priya Sharma',
    gender: 'Female',
    classGrade: 'Class 8',
    board: 'ICSE',
    schoolName: 'Brightlands School, Dehradun',
    dateOfBirth: '2013-09-22',
    admissionDate: '2025-06-10',
    phone: '+91 98371 99887',
    email: 'priya.sharma@gmail.com',
    address: 'B-14, Dalanwala, Dehradun',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
    batchIds: ['batch-c8-found'],
    guardian: {
      fatherName: 'Rajesh Sharma',
      fatherPhone: '+91 98371 99887',
      motherName: 'Priya Sharma',
      motherPhone: '+91 98371 99888',
      parentUserId: 'user-parent-rajesh'
    },
    status: 'active'
  },
  {
    id: 'stud-ankit-12',
    integerId: 3,
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    enrollmentNo: 'APEX/2026/015',
    rollNo: '3',
    name: 'Ankit Bhatt',
    gender: 'Male',
    classGrade: 'Class 12',
    board: 'CBSE',
    schoolName: 'Kendriya Vidyalaya FRI',
    dateOfBirth: '2009-02-18',
    admissionDate: '2024-04-12',
    phone: '+91 98970 44332',
    email: 'ankit.bhatt@gmail.com',
    address: 'H-9, Kaulagarh Road, Dehradun',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
    batchIds: ['batch-c12-phy', 'batch-jee-math'],
    guardian: {
      fatherName: 'Sunil Bhatt',
      fatherPhone: '+91 98970 44331',
      motherName: 'Sunita Bhatt',
      motherPhone: '+91 98970 44332',
      parentUserId: 'user-parent-sunita'
    },
    status: 'active'
  },
  {
    id: 'stud-aarav-10',
    integerId: 4,
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    enrollmentNo: 'APEX/2026/054',
    rollNo: '4',
    name: 'Aarav Joshi',
    gender: 'Male',
    classGrade: 'Class 10',
    board: 'CBSE',
    schoolName: 'The Asian School',
    dateOfBirth: '2011-08-30',
    admissionDate: '2025-05-01',
    phone: '+91 98975 11229',
    email: 'aarav.joshi@gmail.com',
    address: 'Flat 302, Green View, Vasant Vihar',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
    batchIds: ['batch-c10-math', 'batch-c10-sci'],
    guardian: {
      fatherName: 'Vipin Joshi',
      fatherPhone: '+91 98975 11229',
      parentUserId: 'user-parent-vipin'
    },
    status: 'active'
  },
  {
    id: 'stud-sneha-10',
    integerId: 5,
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    enrollmentNo: 'APEX/2026/061',
    rollNo: '5',
    name: 'Sneha Chauhan',
    gender: 'Female',
    classGrade: 'Class 10',
    board: 'CBSE',
    schoolName: 'Convent of Jesus and Mary',
    dateOfBirth: '2011-03-12',
    admissionDate: '2025-04-10',
    phone: '+91 94129 88771',
    email: 'sneha.c@gmail.com',
    address: 'Near Parade Ground, Dehradun',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    batchIds: ['batch-c10-math', 'batch-c10-sci'],
    guardian: {
      fatherName: 'Deepak Chauhan',
      fatherPhone: '+91 94129 88771',
      parentUserId: 'user-parent-deepak'
    },
    status: 'active'
  }
];

export const MOCK_BATCHES: Batch[] = [
  {
    id: 'batch-c10-math',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    name: 'Class 10 - Mathematics (Board Booster)',
    subject: 'Mathematics',
    classGrade: 'Class 10',
    teacherId: 'teach-anjali',
    classroom: 'Hall 1 (Aryabhata Room)',
    scheduleDays: ['Mon', 'Wed', 'Fri'],
    timeSlot: '05:00 PM - 06:30 PM',
    capacity: 25,
    studentIds: ['stud-rahul-10', 'stud-aarav-10', 'stud-sneha-10'],
    feeAmountMonthly: 2000,
    academicYear: '2026-2027',
    status: 'active'
  },
  {
    id: 'batch-c10-sci',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    name: 'Class 10 - Integrated Science (CBSE)',
    subject: 'Science (Physics & Chemistry)',
    classGrade: 'Class 10',
    teacherId: 'teach-rohit',
    classroom: 'Room 2 (CV Raman Lab)',
    scheduleDays: ['Tue', 'Thu', 'Sat'],
    timeSlot: '05:00 PM - 06:30 PM',
    capacity: 30,
    studentIds: ['stud-rahul-10', 'stud-aarav-10', 'stud-sneha-10'],
    feeAmountMonthly: 2200,
    academicYear: '2026-2027',
    status: 'active'
  },
  {
    id: 'batch-c12-phy',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    name: 'Class 12 - Advanced Physics (JEE/NEET Focus)',
    subject: 'Physics',
    classGrade: 'Class 12',
    teacherId: 'teach-rohit',
    classroom: 'Hall 3 (Einstein Theater)',
    scheduleDays: ['Mon', 'Wed', 'Fri'],
    timeSlot: '06:45 PM - 08:15 PM',
    capacity: 35,
    studentIds: ['stud-ankit-12'],
    feeAmountMonthly: 2800,
    academicYear: '2026-2027',
    status: 'active'
  },
  {
    id: 'batch-jee-math',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    name: 'JEE Foundation - Advanced Calculus & Trigonometry',
    subject: 'Mathematics',
    classGrade: 'Class 12',
    teacherId: 'teach-anjali',
    classroom: 'Hall 1 (Aryabhata Room)',
    scheduleDays: ['Tue', 'Thu', 'Sat'],
    timeSlot: '06:45 PM - 08:15 PM',
    capacity: 30,
    studentIds: ['stud-ankit-12'],
    feeAmountMonthly: 3000,
    academicYear: '2026-2027',
    status: 'active'
  },
  {
    id: 'batch-c8-found',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    name: 'Junior Foundation - Class 8 Math & Aptitude',
    subject: 'Math & Logic',
    classGrade: 'Class 8',
    teacherId: 'teach-anjali',
    classroom: 'Room 4',
    scheduleDays: ['Mon', 'Wed', 'Fri'],
    timeSlot: '03:30 PM - 04:45 PM',
    capacity: 20,
    studentIds: ['stud-priya-8'],
    feeAmountMonthly: 1800,
    academicYear: '2026-2027',
    status: 'active'
  }
];

export const MOCK_ATTENDANCE: AttendanceRecord[] = [
  // Rahul Sharma Class 10 Math records
  {
    id: 'att-1',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    studentId: 'stud-rahul-10',
    date: '2026-09-28', // Today
    status: 'present',
    markedByUserId: 'user-teacher-sharma',
    markedAt: '2026-09-28T17:05:00',
    remarks: 'Active in trigonometry problem solving'
  },
  {
    id: 'att-2',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    studentId: 'stud-aarav-10',
    date: '2026-09-28',
    status: 'absent',
    markedByUserId: 'user-teacher-sharma',
    markedAt: '2026-09-28T17:05:00',
    remarks: 'Informed fever',
    whatsappAlertSent: true
  },
  {
    id: 'att-3',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    studentId: 'stud-sneha-10',
    date: '2026-09-28',
    status: 'present',
    markedByUserId: 'user-teacher-sharma',
    markedAt: '2026-09-28T17:05:00'
  },
  // Yesterday's attendance
  {
    id: 'att-4',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-sci',
    studentId: 'stud-rahul-10',
    date: '2026-09-26',
    status: 'present',
    markedByUserId: 'user-teacher-negi',
    markedAt: '2026-09-26T17:02:00'
  },
  {
    id: 'att-5',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    studentId: 'stud-rahul-10',
    date: '2026-09-25',
    status: 'absent',
    markedByUserId: 'user-teacher-sharma',
    markedAt: '2026-09-25T17:10:00',
    remarks: 'Parent confirmed dentist appointment',
    whatsappAlertSent: true
  },
  {
    id: 'att-6',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    studentId: 'stud-rahul-10',
    date: '2026-09-23',
    status: 'present',
    markedByUserId: 'user-teacher-sharma',
    markedAt: '2026-09-23T17:01:00'
  },
  {
    id: 'att-7',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    studentId: 'stud-rahul-10',
    date: '2026-09-21',
    status: 'present',
    markedByUserId: 'user-teacher-sharma',
    markedAt: '2026-09-21T17:03:00'
  },
  {
    id: 'att-8',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c8-found',
    studentId: 'stud-priya-8',
    date: '2026-09-28',
    status: 'present',
    markedByUserId: 'user-teacher-sharma',
    markedAt: '2026-09-28T15:35:00'
  }
];

export const MOCK_INVOICES: FeeInvoice[] = [
  {
    id: 'inv-oct-rahul',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    studentId: 'stud-rahul-10',
    batchId: 'batch-c10-math',
    invoiceNo: 'INV/2026-27/084',
    monthYear: 'October 2026',
    title: 'Monthly Coaching Fee - October 2026 (Math + Science Combo)',
    amount: 4200,
    discount: 200, // combo sibling discount
    lateFee: 0,
    netAmount: 4000,
    paidAmount: 2000,
    dueDate: '2026-10-10',
    status: 'partially_paid',
    createdAt: '2026-09-25',
    payments: [
      {
        id: 'pay-1',
        invoiceId: 'inv-oct-rahul',
        amount: 2000,
        paymentDate: '2026-09-27',
        paymentMethod: 'UPI',
        transactionRef: 'UPI/260927/98432109',
        receivedBy: 'Er. Manoj Verma',
        receiptNo: 'REC-084-A',
        upiApp: 'gpay'
      }
    ]
  },
  {
    id: 'inv-sep-rahul',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    studentId: 'stud-rahul-10',
    batchId: 'batch-c10-math',
    invoiceNo: 'INV/2026-27/031',
    monthYear: 'September 2026',
    title: 'Monthly Coaching Fee - September 2026',
    amount: 4000,
    discount: 0,
    lateFee: 0,
    netAmount: 4000,
    paidAmount: 4000,
    dueDate: '2026-09-10',
    status: 'paid',
    createdAt: '2026-09-01',
    payments: [
      {
        id: 'pay-2',
        invoiceId: 'inv-sep-rahul',
        amount: 4000,
        paymentDate: '2026-09-05',
        paymentMethod: 'UPI',
        transactionRef: 'UPI/260905/77889900',
        receivedBy: 'Er. Manoj Verma',
        receiptNo: 'REC-031-FULL',
        upiApp: 'phonepe'
      }
    ]
  },
  {
    id: 'inv-oct-priya',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    studentId: 'stud-priya-8',
    batchId: 'batch-c8-found',
    invoiceNo: 'INV/2026-27/085',
    monthYear: 'October 2026',
    title: 'Monthly Coaching Fee - Class 8 Junior Foundation',
    amount: 1800,
    discount: 0,
    lateFee: 0,
    netAmount: 1800,
    paidAmount: 1800,
    dueDate: '2026-10-10',
    status: 'paid',
    createdAt: '2026-09-25',
    payments: [
      {
        id: 'pay-3',
        invoiceId: 'inv-oct-priya',
        amount: 1800,
        paymentDate: '2026-09-26',
        paymentMethod: 'UPI',
        transactionRef: 'UPI/260926/11223344',
        receivedBy: 'Er. Manoj Verma',
        receiptNo: 'REC-085-FULL',
        upiApp: 'gpay'
      }
    ]
  },
  {
    id: 'inv-oct-ankit',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    studentId: 'stud-ankit-12',
    batchId: 'batch-c12-phy',
    invoiceNo: 'INV/2026-27/086',
    monthYear: 'October 2026',
    title: 'Monthly Coaching Fee - Class 12 JEE Advanced Combo',
    amount: 5800,
    discount: 300,
    lateFee: 0,
    netAmount: 5500,
    paidAmount: 0,
    dueDate: '2026-10-08',
    status: 'pending',
    createdAt: '2026-09-25',
    payments: []
  },
  {
    id: 'inv-oct-aarav',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    studentId: 'stud-aarav-10',
    batchId: 'batch-c10-math',
    invoiceNo: 'INV/2026-27/087',
    monthYear: 'October 2026',
    title: 'Monthly Coaching Fee - Class 10 Math & Science',
    amount: 4200,
    discount: 0,
    lateFee: 0,
    netAmount: 4200,
    paidAmount: 4200,
    dueDate: '2026-10-10',
    status: 'paid',
    createdAt: '2026-09-25',
    payments: [
      {
        id: 'pay-4',
        invoiceId: 'inv-oct-aarav',
        amount: 4200,
        paymentDate: '2026-09-26',
        paymentMethod: 'Cash',
        transactionRef: 'CASH-REC-087',
        receivedBy: 'Er. Manoj Verma',
        receiptNo: 'REC-087-CASH'
      }
    ]
  },
  {
    // F11 — a term fee split into a dated instalment plan. The first instalment
    // is settled; the next two are still pending, so the ledger shows the
    // 1/3 instalments-paid caption and the timeline's next-due collect button.
    id: 'inv-term-aarav',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    studentId: 'stud-aarav-10',
    batchId: 'batch-c10-math',
    invoiceNo: 'INV/2026-27/088',
    monthYear: 'Term Fee 2026-27',
    title: 'Term Fee 2026-27 (3 instalments)',
    amount: 6000,
    discount: 0,
    lateFee: 0,
    netAmount: 6000,
    paidAmount: 2000,
    dueDate: '2026-09-10',
    status: 'partially_paid',
    createdAt: '2026-09-01',
    payments: [
      {
        id: 'pay-5',
        invoiceId: 'inv-term-aarav',
        amount: 2000,
        paymentDate: '2026-09-05',
        paymentMethod: 'UPI',
        transactionRef: 'UPI/260905/55667788',
        receivedBy: 'Er. Manoj Verma',
        receiptNo: 'REC-088-A',
        upiApp: 'phonepe'
      }
    ],
    installments: [
      {
        id: 'inst-1',
        label: 'Instalment 1',
        amount: 2000,
        dueDate: '2026-09-10',
        status: 'paid',
        paidAmount: 2000,
        paymentIds: ['pay-5']
      },
      {
        id: 'inst-2',
        label: 'Instalment 2',
        amount: 2000,
        dueDate: '2026-10-10',
        status: 'pending',
        paidAmount: 0,
        paymentIds: []
      },
      {
        id: 'inst-3',
        label: 'Instalment 3',
        amount: 2000,
        dueDate: '2026-11-10',
        status: 'pending',
        paidAmount: 0,
        paymentIds: []
      }
    ]
  }
];

// G5 — demo Razorpay payment links. The demo org shows one fulfilled link for
// the partially-paid October invoice so the admin can see the auto-reconcile
// path; real links are created by the Cloud Function.
export const MOCK_PAYMENT_LINKS: RazorpayPaymentLink[] = [
  {
    id: 'link-mock-oct-rahul',
    orgId: 'org-apex',
    invoiceId: 'inv-oct-rahul',
    amountPaise: 200000,
    amount: 2000,
    customerName: 'Mr. Rahul Sharma',
    notes: {
      source: 'vidyaos',
      orgId: 'org-apex',
      invoiceId: 'inv-oct-rahul',
      invoiceNo: 'INV/2026-27/084',
      studentId: 'stud-rahul-10'
    },
    status: 'created',
    rzpLinkId: 'plink_demo_oct_rahul',
    url: 'https://rzp.io/l/vidyaos-demo-oct-rahul',
    createdAt: '2026-10-08T09:30:00.000Z',
    updatedAt: '2026-10-08T09:30:15.000Z'
  }
];

export const MOCK_EXAMS: Exam[] = [
  {
    id: 'exam-c10-math-diag',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    title: 'Unit Diagnostic: Quadratic Equations & Trigonometry',
    subject: 'Mathematics',
    examDate: '2026-09-20',
    timeSlot: '05:00 PM - 06:30 PM',
    maxMarks: 50,
    passingMarks: 18,
    status: 'graded',
    examKind: 'unit'
  },
  {
    id: 'exam-c10-sci-mid',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-sci',
    title: 'Science Assessment: Light & Electricity',
    subject: 'Physics & Chemistry',
    examDate: '2026-09-14',
    timeSlot: '05:00 PM - 06:30 PM',
    maxMarks: 40,
    passingMarks: 15,
    status: 'graded',
    examKind: 'unit'
  },
  {
    id: 'exam-c10-math-boardprep',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    title: 'CBSE Pre-Board Mock Exam 1 (Full Syllabus)',
    subject: 'Mathematics',
    examDate: '2026-10-12',
    timeSlot: '04:30 PM - 07:30 PM',
    maxMarks: 80,
    passingMarks: 27,
    status: 'upcoming',
    examKind: 'board',
    isAllIndia: true
  },
  {
    id: 'exam-c10-air-mock',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    title: 'All-India Mock Series — Test 3 (JEE Foundation)',
    subject: 'Mathematics',
    examDate: '2026-09-28',
    timeSlot: '04:30 PM - 07:30 PM',
    maxMarks: 100,
    passingMarks: 33,
    status: 'graded',
    examKind: 'mock',
    isAllIndia: true
  }
];

export const MOCK_EXAM_RESULTS: ExamResult[] = [
  {
    id: 'res-1',
    examId: 'exam-c10-math-diag',
    studentId: 'stud-rahul-10',
    marksObtained: 44,
    percentage: 88,
    rank: 2,
    percentile: 92,
    teacherRemarks: 'Excellent grasp of Trigonometric identities! Work a bit more on word problems.',
    status: 'graded'
  },
  {
    id: 'res-2',
    examId: 'exam-c10-math-diag',
    studentId: 'stud-aarav-10',
    marksObtained: 47,
    percentage: 94,
    rank: 1,
    percentile: 98,
    teacherRemarks: 'Flawless calculation and clean presentation.',
    status: 'graded'
  },
  {
    id: 'res-3',
    examId: 'exam-c10-math-diag',
    studentId: 'stud-sneha-10',
    marksObtained: 39,
    percentage: 78,
    rank: 3,
    percentile: 85,
    teacherRemarks: 'Good attempt. Needs revision in quadratic formula derivation.',
    status: 'graded'
  },
  {
    id: 'res-4',
    examId: 'exam-c10-sci-mid',
    studentId: 'stud-rahul-10',
    marksObtained: 35,
    percentage: 87.5,
    rank: 1,
    percentile: 95,
    teacherRemarks: 'Ray diagrams were neatly drawn with arrows. Keep it up!',
    status: 'graded'
  },
  {
    id: 'res-air-1',
    examId: 'exam-c10-air-mock',
    studentId: 'stud-rahul-10',
    marksObtained: 88,
    percentage: 88,
    rank: 2,
    percentile: 92,
    teacherRemarks: 'Strong national standing — tighten the algebra to crack the top 100.',
    status: 'graded',
    externalRank: 247,
    externalTotalStudents: 4500,
    externalPercentile: 94.5
  },
  {
    id: 'res-air-2',
    examId: 'exam-c10-air-mock',
    studentId: 'stud-aarav-10',
    marksObtained: 94,
    percentage: 94,
    rank: 1,
    percentile: 98,
    teacherRemarks: 'All-India topper material. Consistent and accurate.',
    status: 'graded',
    externalRank: 61,
    externalTotalStudents: 4500,
    externalPercentile: 98.6
  },
  {
    id: 'res-air-3',
    examId: 'exam-c10-air-mock',
    studentId: 'stud-sneha-10',
    marksObtained: 71,
    percentage: 71,
    rank: 3,
    percentile: 80,
    teacherRemarks: 'Good national placement. Focus on time management in Section C.',
    status: 'graded',
    externalRank: 1284,
    externalTotalStudents: 4500,
    externalPercentile: 71.5
  }
];

export const MOCK_ASSIGNMENTS: Assignment[] = [
  {
    id: 'assign-1',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    title: 'NCERT Exemplar Problems - Height and Distance',
    description: 'Solve questions 1 through 15 from NCERT Exemplar Chapter 9 in your register notebook.',
    subject: 'Mathematics',
    teacherId: 'teach-anjali',
    dueDate: '2026-10-02',
    maxPoints: 20,
    attachments: [
      { name: 'Height_Distance_Worksheet_Apex.pdf', url: '#', size: '1.2 MB' }
    ],
    submissions: [
      { studentId: 'stud-rahul-10', status: 'submitted', submittedAt: '2026-09-27T19:30:00', grade: '19/20', feedback: 'Very neat working' },
      { studentId: 'stud-aarav-10', status: 'pending' },
      { studentId: 'stud-sneha-10', status: 'submitted', submittedAt: '2026-09-28T08:15:00' }
    ]
  },
  {
    id: 'assign-2',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-sci',
    title: 'Refraction & Lens Formula Practice Numericals',
    description: 'Calculate focal length, magnification and nature of image for given 8 problem statements.',
    subject: 'Physics',
    teacherId: 'teach-rohit',
    dueDate: '2026-10-05',
    maxPoints: 15,
    attachments: [
      { name: 'Optics_Practice_Sheet.pdf', url: '#', size: '850 KB' }
    ],
    submissions: [
      { studentId: 'stud-rahul-10', status: 'pending' },
      { studentId: 'stud-aarav-10', status: 'pending' }
    ]
  }
];

export const MOCK_STUDY_MATERIALS: StudyMaterial[] = [
  {
    id: 'mat-1',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    title: 'Trigonometry Formula Sheet & Quick Revision Map',
    subject: 'Mathematics',
    type: 'pdf',
    fileUrl: '#',
    fileSize: '1.4 MB',
    uploadedByTeacherId: 'teach-anjali',
    uploadedAt: '2026-09-22',
    chapterTopic: 'Chapter 8 & 9 - Trigonometry'
  },
  {
    id: 'mat-2',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-sci',
    title: 'Electricity Class Notes with Derivations (Joule Heating Law)',
    subject: 'Physics',
    type: 'notes',
    fileUrl: '#',
    fileSize: '2.8 MB',
    uploadedByTeacherId: 'teach-rohit',
    uploadedAt: '2026-09-18',
    chapterTopic: 'Chapter 12 - Electricity'
  },
  {
    id: 'mat-3',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    title: 'Previous 5 Years CBSE Solved Board Papers (Math Standard)',
    subject: 'Mathematics',
    type: 'practice_paper',
    fileUrl: '#',
    fileSize: '4.5 MB',
    uploadedByTeacherId: 'teach-anjali',
    uploadedAt: '2026-09-10',
    chapterTopic: 'Board Practice Vault'
  }
];

export const MOCK_TIMETABLE: TimetableSlot[] = [
  {
    id: 'tt-1',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    dayOfWeek: 'Monday',
    startTime: '17:00',
    endTime: '18:30',
    classroom: 'Hall 1 (Aryabhata Room)',
    teacherId: 'teach-anjali',
    subject: 'Class 10 Mathematics',
    meetUrl: 'https://meet.google.com/abc-defg-hij'
  },
  {
    id: 'tt-2',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c12-phy',
    dayOfWeek: 'Monday',
    startTime: '18:45',
    endTime: '20:15',
    classroom: 'Hall 3 (Einstein Theater)',
    teacherId: 'teach-rohit',
    subject: 'Class 12 Advanced Physics',
    meetUrl: 'https://us02web.zoom.us/j/9876543210',
    meetPassword: 'physics12'
  },
  {
    id: 'tt-3',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-sci',
    dayOfWeek: 'Tuesday',
    startTime: '17:00',
    endTime: '18:30',
    classroom: 'Room 2 (CV Raman Lab)',
    teacherId: 'teach-rohit',
    subject: 'Class 10 Integrated Science'
  },
  {
    id: 'tt-4',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-jee-math',
    dayOfWeek: 'Tuesday',
    startTime: '18:45',
    endTime: '20:15',
    classroom: 'Hall 1 (Aryabhata Room)',
    teacherId: 'teach-anjali',
    subject: 'JEE Foundation Math'
  },
  {
    id: 'tt-5',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    dayOfWeek: 'Wednesday',
    startTime: '17:00',
    endTime: '18:30',
    classroom: 'Hall 1 (Aryabhata Room)',
    teacherId: 'teach-anjali',
    subject: 'Class 10 Mathematics'
  },
  {
    id: 'tt-6',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-sci',
    dayOfWeek: 'Thursday',
    startTime: '17:00',
    endTime: '18:30',
    classroom: 'Room 2 (CV Raman Lab)',
    teacherId: 'teach-rohit',
    subject: 'Class 10 Integrated Science'
  },
  {
    id: 'tt-7',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-math',
    dayOfWeek: 'Friday',
    startTime: '17:00',
    endTime: '18:30',
    classroom: 'Hall 1 (Aryabhata Room)',
    teacherId: 'teach-anjali',
    subject: 'Class 10 Mathematics'
  },
  {
    id: 'tt-8',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId: 'batch-c10-sci',
    dayOfWeek: 'Saturday',
    startTime: '17:00',
    endTime: '18:30',
    classroom: 'Room 2 (CV Raman Lab)',
    teacherId: 'teach-rohit',
    subject: 'Class 10 Integrated Science'
  }
];

export const MOCK_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-1',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    title: 'Dussehra Holiday & Extra Doubt Counter Timings',
    content: 'The academy will remain closed on 2nd October for Gandhi Jayanti and 11th-12th October for Vijayadashami. Extra doubt sessions for Class 10 Math will run Sunday 10 AM to 1 PM.',
    targetAudience: 'all',
    priority: 'normal',
    createdAt: '2026-09-27T10:00:00',
    createdBy: 'Er. Manoj Verma',
    channel: ['in-app', 'whatsapp']
  },
  {
    id: 'ann-2',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    title: 'Pre-Board Mock Series Registration Open',
    content: 'Full length 3-hour CBSE pattern test series begins 12th October. All Class 10 students must be seated 15 minutes before exam schedule.',
    targetAudience: 'batch',
    targetBatchId: 'batch-c10-math',
    priority: 'urgent',
    createdAt: '2026-09-26T14:30:00',
    createdBy: 'Prof. Anjali Sharma',
    channel: ['in-app', 'whatsapp'],
    whatsappTemplate: 'Dear Parent, Pre-Board Mock Series for Class 10 Math begins on 12th Oct. Detailed schedule is visible in your VidyaOS Parent App.'
  },
  {
    id: 'ann-3',
    orgId: 'org-apex',
    title: 'Monthly Fee Reminder for October 2026',
    content: 'Kindly clear the pending course fee on or before 10th October to avoid late processing charges. You can pay seamlessly via UPI / GPay / PhonePe from your Parent Portal.',
    targetAudience: 'parents',
    priority: 'urgent',
    createdAt: '2026-09-25T09:00:00',
    createdBy: 'Er. Manoj Verma',
    channel: ['in-app', 'whatsapp', 'sms'],
    whatsappTemplate: 'Dear Parent, October monthly course fee is due by 10th Oct. Tap the link to view invoice & pay via UPI.'
  }
];

/**
 * DEV-only demo seed for the Audit Trail (F1). These entries are NOT written to
 * Firestore during seeding — `subscribeToAuditLogs` serves them directly as the
 * demo-persona fallback, exactly like the other MOCK_* collections.
 */
export const MOCK_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'audit-mock-1',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    actorUserId: 'user-apex-admin',
    actorName: 'Er. Manoj Verma',
    actorRole: 'CENTER_ADMIN',
    action: 'create',
    targetType: 'student',
    targetId: 'stud-rahul-10',
    summary: 'Admitted Rahul Sharma (Class 10 CBSE) and provisioned student + parent logins.',
    createdAt: '2026-09-18T10:12:00.000Z',
    createdAtMs: new Date('2026-09-18T10:12:00.000Z').getTime()
  },
  {
    id: 'audit-mock-2',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    actorUserId: 'user-apex-admin',
    actorName: 'Er. Manoj Verma',
    actorRole: 'CENTER_ADMIN',
    action: 'create',
    targetType: 'invoice',
    targetId: 'inv-rahul-oct',
    summary: 'Generated October 2026 monthly fee invoice of ₹3,200 for Rahul Sharma.',
    createdAt: '2026-09-25T09:05:00.000Z',
    createdAtMs: new Date('2026-09-25T09:05:00.000Z').getTime()
  },
  {
    id: 'audit-mock-3',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    actorUserId: 'user-apex-staff',
    actorName: 'Pooja Verma',
    actorRole: 'STAFF',
    action: 'verify',
    targetType: 'payment',
    targetId: 'inv-rahul-oct',
    summary: 'Verified UPI payment ₹3,200 (ref 4073 1029 8811) — invoice now fully paid.',
    createdAt: '2026-09-28T17:40:00.000Z',
    createdAtMs: new Date('2026-09-28T17:40:00.000Z').getTime()
  },
  {
    id: 'audit-mock-4',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    actorUserId: 'user-teacher-sharma',
    actorName: 'Prof. Anjali Sharma',
    actorRole: 'TEACHER',
    action: 'create',
    targetType: 'exam',
    targetId: 'exam-c10-math-1',
    summary: 'Scheduled "Class 10 Monthly Math Diagnostic" for 5 October 2026 (max 80 marks).',
    createdAt: '2026-09-29T08:30:00.000Z',
    createdAtMs: new Date('2026-09-29T08:30:00.000Z').getTime()
  },
  {
    id: 'audit-mock-5',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    actorUserId: 'user-apex-admin',
    actorName: 'Er. Manoj Verma',
    actorRole: 'CENTER_ADMIN',
    action: 'update',
    targetType: 'batch',
    targetId: 'batch-c10-math',
    summary: 'Enrolled Rahul Sharma into Class 10 Mathematics Batch A and synced the roster.',
    createdAt: '2026-10-01T11:20:00.000Z',
    createdAtMs: new Date('2026-10-01T11:20:00.000Z').getTime()
  }
];

/**
 * DEV-only demo seed for the Leads pipeline (F2). Served directly as the
 * demo-persona fallback by `subscribeToInquiries` — never seeded into Firestore.
 */
export const MOCK_INQUIRIES: Inquiry[] = [
  {
    id: 'inq-1',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    name: 'Priya Singh',
    phone: '+91 98120 33445',
    email: 'priya.singh@example.com',
    classGrade: 'Class 10',
    board: 'CBSE',
    subjects: ['Mathematics', 'Science'],
    source: 'whatsapp',
    status: 'new',
    followUpDate: '2026-10-08',
    notes: [
      {
        authorId: 'user-apex-admin',
        authorName: 'Er. Manoj Verma',
        text: 'Mother enquired about Class 10 integrated batch. Sent fee structure on WhatsApp.',
        createdAt: '2026-10-07T09:15:00.000Z'
      }
    ],
    createdByUserId: 'user-apex-admin',
    createdByName: 'Er. Manoj Verma',
    createdAt: '2026-10-07T09:15:00.000Z',
    createdAtMs: new Date('2026-10-07T09:15:00.000Z').getTime()
  },
  {
    id: 'inq-2',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    name: 'Arjun Mehta',
    phone: '+91 99887 66554',
    classGrade: 'Class 12',
    board: 'State Board',
    subjects: ['Physics'],
    source: 'walkin',
    status: 'contacted',
    followUpDate: '2026-10-09',
    notes: [
      {
        authorId: 'user-apex-staff',
        authorName: 'Pooja Verma',
        text: 'Walk-in with father; discussed NEET Foundation physics batch and demo class timings.',
        createdAt: '2026-10-06T16:40:00.000Z'
      }
    ],
    createdByUserId: 'user-apex-staff',
    createdByName: 'Pooja Verma',
    createdAt: '2026-10-06T16:40:00.000Z',
    createdAtMs: new Date('2026-10-06T16:40:00.000Z').getTime()
  },
  {
    id: 'inq-3',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    name: 'Sneha Patel',
    phone: '+91 97654 32109',
    email: 'sneha.patel@example.com',
    classGrade: 'Class 8',
    board: 'CBSE',
    subjects: ['Mathematics'],
    source: 'referral',
    status: 'demo_booked',
    followUpDate: '2026-10-10',
    interestedBatchIds: ['batch-c10-math'],
    notes: [
      {
        authorId: 'user-apex-staff',
        authorName: 'Pooja Verma',
        text: 'Referred by Rahul Sharma family. Demo class booked for Saturday 5 PM batch.',
        createdAt: '2026-10-05T12:10:00.000Z'
      }
    ],
    createdByUserId: 'user-apex-staff',
    createdByName: 'Pooja Verma',
    createdAt: '2026-10-05T12:10:00.000Z',
    createdAtMs: new Date('2026-10-05T12:10:00.000Z').getTime()
  },
  {
    id: 'inq-4',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    name: 'Vikram Nair',
    phone: '+91 98910 22334',
    classGrade: 'Class 11',
    board: 'CBSE',
    subjects: ['Chemistry'],
    source: 'online',
    status: 'lost',
    notes: [
      {
        authorId: 'user-apex-staff',
        authorName: 'Pooja Verma',
        text: 'Could not follow up — opted for an online-only platform. Left a note in case they return next term.',
        createdAt: '2026-10-01T11:00:00.000Z'
      }
    ],
    createdByUserId: 'user-apex-staff',
    createdByName: 'Pooja Verma',
    createdAt: '2026-09-28T11:00:00.000Z',
    createdAtMs: new Date('2026-09-28T11:00:00.000Z').getTime()
  }
];

/**
 * DEV-only demo seed for leave requests (F3). Served directly as the
 * demo-persona fallback by `subscribeToLeaveRequests` — never seeded into
 * Firestore. Dates are computed relative to "today" so the board always shows
 * a live upcoming request alongside a decided one.
 */
const leaveDayOffset = (offsetDays: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return getIndiaDateString(d);
};

export const MOCK_LEAVE_REQUESTS: LeaveRequest[] = [
  {
    id: 'leave-mock-1',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    requesterType: 'student',
    studentId: 'stud-rahul-10',
    requestedByUserId: 'user-parent-rajesh',
    requestedByName: 'Rajesh Sharma',
    startDate: leaveDayOffset(1),
    endDate: leaveDayOffset(2),
    reason: 'Fever since last night — doctor has advised rest for two days.',
    category: 'sick',
    status: 'pending',
    createdAt: new Date().toISOString(),
    createdAtMs: Date.now() - 30 * 60 * 1000
  },
  {
    id: 'leave-mock-2',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    requesterType: 'student',
    studentId: 'stud-priya-8',
    requestedByUserId: 'user-parent-rajesh',
    requestedByName: 'Rajesh Sharma',
    startDate: leaveDayOffset(-6),
    endDate: leaveDayOffset(-5),
    reason: 'Family wedding out of town — both batch classes will be missed.',
    category: 'family',
    status: 'approved',
    reviewedByUserId: 'user-apex-admin',
    reviewedByName: 'Er. Manoj Verma',
    reviewedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
    reviewNote: 'Approved — attendance marked excused for the two days.',
    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    createdAtMs: Date.now() - 7 * 24 * 60 * 60 * 1000
  },
  {
    id: 'leave-mock-3',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    requesterType: 'teacher',
    teacherId: 'teach-anjali',
    requestedByUserId: 'user-teacher-sharma',
    requestedByName: 'Prof. Anjali Sharma',
    startDate: leaveDayOffset(5),
    endDate: leaveDayOffset(6),
    reason: 'Paper presentation at the regional mathematics symposium.',
    category: 'exam',
    status: 'pending',
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    createdAtMs: Date.now() - 2 * 60 * 60 * 1000
  }
];

// ---------------------------------------------------------------------------
// F4 — faculty self-attendance + salary slips (development fallback only;
// no seeding entry exists, prod reads Firestore alone).
// ---------------------------------------------------------------------------

/** One demo row per (teacher, day) for the last few days of the Staff Ops grid. */
const attendanceRow = (
  id: string,
  teacherId: string,
  date: string,
  status: TeacherAttendance['status'],
  markedByUserId: string,
  extra: Partial<TeacherAttendance> = {}
): TeacherAttendance => ({
  id,
  orgId: 'org-apex',
  branchId: 'branch-rajpur',
  teacherId,
  date,
  status,
  markedByUserId,
  markedAt: new Date().toISOString(),
  ...extra
});

export const MOCK_TEACHER_ATTENDANCE: TeacherAttendance[] = [
  attendanceRow('tatt-teach-anjali-today', 'teach-anjali', leaveDayOffset(0), 'present',
    'user-teacher-sharma', { checkIn: '09:58' }),
  attendanceRow('tatt-teach-rohit-today', 'teach-rohit', leaveDayOffset(0), 'present',
    'user-teacher-negi', { checkIn: '16:02' }),
  attendanceRow('tatt-teach-anjali-1', 'teach-anjali', leaveDayOffset(-1), 'present',
    'user-teacher-sharma', { checkIn: '10:02', checkOut: '16:30' }),
  attendanceRow('tatt-teach-rohit-1', 'teach-rohit', leaveDayOffset(-1), 'present',
    'user-teacher-negi', { checkIn: '16:05', checkOut: '19:40' }),
  attendanceRow('tatt-teach-anjali-2', 'teach-anjali', leaveDayOffset(-2), 'half_day',
    'user-apex-admin', { checkIn: '10:00', checkOut: '13:00', remarks: 'Left after the morning batch.' }),
  attendanceRow('tatt-teach-rohit-2', 'teach-rohit', leaveDayOffset(-2), 'on_leave',
    'user-apex-admin', { remarks: 'Approved sick leave.' }),
  attendanceRow('tatt-teach-anjali-4', 'teach-anjali', leaveDayOffset(-4), 'present',
    'user-teacher-sharma', { checkIn: '09:55', checkOut: '16:25' }),
  attendanceRow('tatt-teach-rohit-4', 'teach-rohit', leaveDayOffset(-4), 'absent',
    'user-apex-admin', { remarks: 'No check-in, no notice.' })
];

export const MOCK_SALARY_SLIPS: SalarySlip[] = [
  {
    id: 'slip-mock-anjali-sep',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    teacherId: 'teach-anjali',
    monthYear: 'September 2026',
    basic: 30000,
    allowances: 2500,
    deductions: 0,
    netAmount: 32500,
    paidAmount: 32500,
    status: 'paid',
    paymentMethod: 'UPI',
    paidAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    paidBy: 'Er. Manoj Verma',
    issuedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    createdAtMs: Date.now() - 5 * 24 * 60 * 60 * 1000
  },
  {
    id: 'slip-mock-rohit-sep',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    teacherId: 'teach-rohit',
    monthYear: 'September 2026',
    basic: 24000,
    allowances: 1500,
    deductions: 1000,
    netAmount: 24500,
    paidAmount: 0,
    status: 'issued',
    issuedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    createdAtMs: Date.now() - 2 * 24 * 60 * 60 * 1000
  }
];

// ---------------------------------------------------------------------------
// F5 — expense ledger (development fallback only; prod reads Firestore alone).
// Dated in the same month as the demo invoices/slips so the Profit & Loss tab
// has a complete month to show before the owner records their own.
// ---------------------------------------------------------------------------

const expenseRow = (
  id: string,
  title: string,
  category: Expense['category'],
  amount: number,
  expenseDate: string,
  paymentMethod: Expense['paymentMethod'],
  extra: Partial<Expense> = {}
): Expense => ({
  id,
  orgId: 'org-apex',
  branchId: 'branch-rajpur',
  title,
  category,
  amount,
  expenseDate,
  paymentMethod,
  recordedByUserId: 'user-apex-admin',
  recordedByName: 'Er. Manoj Verma',
  createdAt: `${expenseDate}T10:00:00.000Z`,
  createdAtMs: Date.parse(`${expenseDate}T10:00:00.000Z`),
  ...extra
});

export const MOCK_EXPENSES: Expense[] = [
  expenseRow('exp-rent-sep', 'Centre rent — Rajpur Road', 'rent', 32000, '2026-09-01', 'NetBanking', {
    vendor: 'Rajpur Property LLP'
  }),
  expenseRow('exp-elec-sep', 'Electricity bill', 'electricity', 6400, '2026-09-05', 'UPI', {
    vendor: 'UPCL'
  }),
  expenseRow('exp-internet-sep', 'Broadband + WiFi', 'internet', 1499, '2026-09-03', 'Card', {
    vendor: 'Airtel'
  }),
  expenseRow('exp-print-sep', 'Test papers & stationery', 'printing', 3800, '2026-09-12', 'Cash', {
    vendor: 'Sharma Stationers'
  }),
  expenseRow('exp-maint-sep', 'Whiteboard & fan repair', 'maintenance', 2200, '2026-09-18', 'Cash', {
    notes: 'Two ceiling fans rewound.'
  })
];

/**
 * F7 — demo syllabus checklists so the coverage bars have something to show
 * before an admin runs "Generate from template". Mixed statuses (2 done, 1 in
 * progress, rest untouched) make the progress math visibly non-trivial.
 */
export const MOCK_SYLLABUS_TOPICS: SyllabusTopic[] = [
  // batch-c10-math — CBSE Class 10 Mathematics (first 8 of 15 chapters seeded)
  sylRow('syl-c10m-1', 'batch-c10-math', 'Mathematics', 'Class 10', 'CBSE', 1, 'Real Numbers', 'completed', 'teach-anjali', '2026-09-08'),
  sylRow('syl-c10m-2', 'batch-c10-math', 'Mathematics', 'Class 10', 'CBSE', 2, 'Polynomials', 'completed', 'teach-anjali', '2026-09-15'),
  sylRow('syl-c10m-3', 'batch-c10-math', 'Mathematics', 'Class 10', 'CBSE', 3, 'Pair of Linear Equations in Two Variables', 'in_progress', 'teach-anjali', '2026-09-24'),
  sylRow('syl-c10m-4', 'batch-c10-math', 'Mathematics', 'Class 10', 'CBSE', 4, 'Quadratic Equations', 'not_started'),
  sylRow('syl-c10m-5', 'batch-c10-math', 'Mathematics', 'Class 10', 'CBSE', 5, 'Arithmetic Progressions', 'not_started'),
  sylRow('syl-c10m-6', 'batch-c10-math', 'Mathematics', 'Class 10', 'CBSE', 6, 'Triangles', 'not_started'),
  sylRow('syl-c10m-7', 'batch-c10-math', 'Mathematics', 'Class 10', 'CBSE', 7, 'Coordinate Geometry', 'not_started'),
  sylRow('syl-c10m-8', 'batch-c10-math', 'Mathematics', 'Class 10', 'CBSE', 8, 'Introduction to Trigonometry', 'not_started'),

  // batch-c12-phy — CBSE Class 12 Physics (first 6 of 14 chapters seeded)
  sylRow('syl-c12p-1', 'batch-c12-phy', 'Physics', 'Class 12', 'CBSE', 1, 'Electric Charges and Fields', 'completed', 'teach-rohit', '2026-09-10'),
  sylRow('syl-c12p-2', 'batch-c12-phy', 'Physics', 'Class 12', 'CBSE', 2, 'Electrostatic Potential and Capacitance', 'in_progress', 'teach-rohit', '2026-09-26'),
  sylRow('syl-c12p-3', 'batch-c12-phy', 'Physics', 'Class 12', 'CBSE', 3, 'Current Electricity', 'not_started'),
  sylRow('syl-c12p-4', 'batch-c12-phy', 'Physics', 'Class 12', 'CBSE', 4, 'Moving Charges and Magnetism', 'not_started'),
  sylRow('syl-c12p-5', 'batch-c12-phy', 'Physics', 'Class 12', 'CBSE', 5, 'Magnetism and Matter', 'not_started'),
  sylRow('syl-c12p-6', 'batch-c12-phy', 'Physics', 'Class 12', 'CBSE', 6, 'Electromagnetic Induction', 'not_started')
];

function sylRow(
  id: string,
  batchId: string,
  subject: string,
  classGrade: string,
  board: SyllabusTopic['board'],
  sequence: number,
  title: string,
  status: SyllabusTopic['status'],
  coveredByTeacherId?: string,
  coveredDate?: string
): SyllabusTopic {
  return {
    id,
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    batchId,
    subject,
    classGrade,
    board,
    chapter: `Chapter ${sequence}`,
    title,
    sequence,
    status,
    coveredByTeacherId,
    coveredAt: coveredDate ? `${coveredDate}T09:00:00.000Z` : undefined,
    coveredDate,
    createdAt: '2026-09-01T00:00:00.000Z'
  };
}

// ---------------------------------------------------------------------------
// F8 — PTM (parent–teacher meeting) demo window.
// The slots come from the very same `generatePtmSlots` the app runs, so the
// demo grid exercises real slot-cutting code rather than hand-written rows.
// ---------------------------------------------------------------------------
const MOCK_PTM_EVENT: PtmEvent = {
  id: 'ptm-oct',
  orgId: 'org-apex',
  branchId: 'branch-rajpur',
  title: 'Parent–Teacher Meeting (October)',
  date: '2026-10-11',
  startTime: '16:00',
  endTime: '18:00',
  slotMinutes: 15,
  teacherIds: ['teach-anjali', 'teach-rohit'],
  notes:
    'Meet the class teacher, review Term 1 progress and the pre-board plan. One family per slot — please arrive five minutes early.',
  createdBy: 'user-apex-admin',
  createdAt: '2026-10-01T09:00:00.000Z'
};

export const MOCK_PTM_EVENTS: PtmEvent[] = [MOCK_PTM_EVENT];

/** Two families already claimed seats so the demo grid isn't all-green. */
export const MOCK_PTM_SLOTS: PtmSlot[] = generatePtmSlots(MOCK_PTM_EVENT).map(slot => {
  const claim =
    slot.id === `ptm-${MOCK_PTM_EVENT.id}-teach-anjali-1`
      ? {
          bookedByUserId: 'user-parent-rajesh',
          bookedStudentId: 'stud-rahul-10',
          bookedForName: 'Rahul Sharma',
          bookedAt: '2026-10-02T10:12:00.000Z'
        }
      : slot.id === `ptm-${MOCK_PTM_EVENT.id}-teach-rohit-4`
      ? {
          bookedByUserId: 'user-parent-rajesh',
          bookedStudentId: 'stud-priya-8',
          bookedForName: 'Priya Sharma',
          bookedAt: '2026-10-03T14:40:00.000Z'
        }
      : null;
  return claim ? { ...slot, status: 'booked' as const, ...claim } : slot;
});

// ---------------------------------------------------------------------------
// F9 — issued-document accession register demo rows.
// One ID card already printed for a Class 10 learner, and one Transfer
// Certificate already issued (APEXACADEMY/2026/001) so the register view and
// the auto-increment show a non-empty history out of the box.
// ---------------------------------------------------------------------------
export const MOCK_ISSUED_DOCUMENTS: IssuedDocument[] = [
  {
    id: 'doc-idcard-rahul',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    studentId: 'stud-rahul-10',
    type: 'id_card',
    tcNo: null,
    leavingDate: null,
    remarks: null,
    issuedAt: '2026-04-06T09:30:00.000Z',
    issuedByUserId: 'user-apex-admin',
    issuedByName: 'Apex Front Desk'
  },
  {
    id: 'doc-tc-priya',
    orgId: 'org-apex',
    branchId: 'branch-rajpur',
    studentId: 'stud-priya-8',
    type: 'tc',
    tcNo: 'APEXACADEMY/2026/001',
    leavingDate: '2026-03-31',
    remarks: 'Course completed with distinction. All dues cleared. Conduct: Excellent.',
    issuedAt: '2026-04-02T11:15:00.000Z',
    issuedByUserId: 'user-apex-admin',
    issuedByName: 'Apex Admin'
  }
];
