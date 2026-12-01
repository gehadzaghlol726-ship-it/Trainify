import { CategoryCardData, Course, RegistrationStep } from '../types/course';

export const HERO_BANNER_IMAGE =
  '/src/assets/images/hero_trainify_banner_1795719871853.jpg';

export const COURSES_DATA: Course[] = [
  {
    id: 'frontend',
    title: 'كورس Front-End Development',
    category: 'course',
    categoryLabel: 'كورس',
    statusType: 'open',
    statusLabel: 'متاح للتسجيل',
    lecturesStatus: 'متاح للتسجيل للدفعة الجديدة',
    instructors: 'م/ جهاد زغلول – م/ نسمة أشرف',
    instructorRoleLabel: 'المحاضرون',
    schedule: 'أونلاين – مرتين أسبوعياً',
    description:
      'تطوير واجهات المواقع والتطبيقات التفاعلية وبناء صفحات ويب متجاوبة مع مختلف الشاشات (HTML, CSS, JavaScript, React).',
    track: 'tech',
    trackLabel: 'المسارات التكنولوجية والهندسية',
    imageUrl: '/src/assets/images/course_frontend_dev_1795719868313.jpg',
    imageAlt: 'بيئة عمل تطوير واجهات الويب لكورس Front-End Development',
    coverTheme: 'blue',
    iconName: 'code',
    highlights: [
      'بناء هيكل الصفحات وتنسيقها باحترافية باستخدام HTML5 وCSS3',
      'تصميم واجهات متجاوبة تعمل بسلاسة على جميع أحجام الشاشات',
      'برمجة التفاعلات وإدارة منطق الواجهة باستخدام JavaScript الحديثة',
      'تطوير تطبيقات تفاعلية منظمة بمكتبة React ومشروع عملي بنهاية الكورس',
    ],
  },
  {
    id: 'car-mechanics',
    title: 'كورس ميكانيكا السيارات',
    category: 'course',
    categoryLabel: 'كورس',
    statusType: 'ongoing',
    statusLabel: 'جاري التنفيذ',
    lecturesStatus: 'متبقي محاضرتان على نهاية الدفعة',
    remainingInfo:
      'بدأت الدفعة الحالية بالفعل ومتبقي محاضرتان فقط على الانتهاء (خلال أسبوع تقريباً)، وسيتم فتح التسجيل للدفعة الجديدة فور اختتامها.',
    instructors: 'م/ جهاد سيد',
    instructorRoleLabel: 'المحاضر',
    schedule: 'عملي ونظري – دفعة حالية',
    description:
      'آلية عمل أجزاء السيارة وأنظمتها الميكانيكية الأساسية، وكيفية فهم الأعطال الشائعة وتشخيصها وصيانتها بشكل عملي ومبسط.',
    track: 'engineering',
    trackLabel: 'المسارات التكنولوجية والهندسية',
    imageUrl: '/src/assets/images/course_auto_mechanics_1795719870705.jpg',
    imageAlt: 'ورشة فحص محرك وأنظمة السيارة لكورس ميكانيكا السيارات',
    coverTheme: 'navy',
    iconName: 'car',
    highlights: [
      'فهم دورة عمل المحرك وأنظمة التبريد والتزييت والوقود',
      'التعرف على منظومة نقل الحركة والفرامل والتعليق',
      'أساسيات الفحص وتشخيص الأعطال الشائعة وصيانتها',
      'تطبيقات ميدانية عملية ومباشرة داخل الورش الهندسية',
    ],
  },
  {
    id: 'electronics-arduino',
    title: 'كورس أساسيات الإلكترونيات والأردوينو',
    category: 'course',
    categoryLabel: 'كورس',
    statusType: 'ongoing',
    statusLabel: 'جاري التنفيذ',
    lecturesStatus: 'متبقي 4 محاضرات على نهاية الدفعة',
    remainingInfo:
      'بدأت الدفعة الحالية بالفعل ومتبقي 4 محاضرات على انتهائها (نحو أسبوعين تقريباً)، ويمكنك استكشاف الكورسات المتاحة حالياً أو انتظار الدفعة القادمة.',
    instructors: 'م/ أسماء جمال – م/ كريم مصطفى',
    instructorRoleLabel: 'المحاضرون',
    schedule: 'عملي – دفعة حالية',
    description:
      'أساسيات العناصر والمكونات الإلكترونية وتوصيل الدوائر، ثم برمجة وتطبيقات الأردوينو لقراءة الحساسات والتحكم في المخرجات وتنفيذ مشاريع عملية.',
    track: 'engineering',
    trackLabel: 'المسارات التكنولوجية والهندسية',
    imageUrl: '/src/assets/images/course_arduino_electronics_1795719869676.jpg',
    imageAlt: 'لوحة أردوينو ودوائر إلكترونية وحساسات على طاولة المعمل',
    coverTheme: 'purple',
    iconName: 'cpu',
    highlights: [
      'فهم العناصر والمكونات الإلكترونية الأساسية وقراءة المخططات',
      'توصيل الدوائر واختبارها عملياً على لوحات التجارب',
      'برمجة متحكم Arduino لقراءة الحساسات والتحكم في المخرجات',
      'تنفيذ مشاريع إلكترونية عملية متكاملة خطوة بخطوة',
    ],
  },
  {
    id: 'icdl',
    title: 'كورس ICDL',
    category: 'course',
    categoryLabel: 'كورس',
    statusType: 'open',
    statusLabel: 'متاح للتسجيل',
    lecturesStatus: 'متاح للتسجيل',
    instructors: 'م/ محمد سعيد',
    instructorRoleLabel: 'المحاضر',
    schedule: '3 أسابيع – مسائي',
    description:
      'المهارات الأساسية لاستخدام الكمبيوتر والتطبيقات المكتبية وإدارة الملفات والعمل اليومي بكفاءة.',
    track: 'office',
    trackLabel: 'المهارات الرقمية والتطبيقات المكتبية',
    imageUrl: '/src/assets/images/course_icdl_office_1795719870268.jpg',
    imageAlt: 'حاسوب محمول وتطبيقات مكتبية وجداول بيانات لكورس ICDL',
    coverTheme: 'indigo',
    iconName: 'monitor',
    highlights: [
      'إتقان التعامل مع نظام التشغيل وإدارة الملفات والمجلدات بكفاءة',
      'تنسيق المستندات والتقارير الاحترافية في برنامج Word',
      'تحليل الجداول والبيانات والمعادلات في برنامج Excel',
      'إعداد العروض التقديمية المنظمة وتنظيم العمل اليومي عبر PowerPoint',
    ],
  },
  {
    id: 'ai-basics',
    title: 'كورس AI Basics',
    category: 'course',
    categoryLabel: 'كورس',
    statusType: 'ongoing',
    statusLabel: 'جاري التنفيذ',
    lecturesStatus: 'تم شرح محاضرتين حتى الآن',
    remainingInfo:
      'بدأ الكورس بالفعل (مدته الإجمالية شهر واحد)، وتم شرح محاضرتين حتى الآن، ويتبقى نحو 3 أسابيع على انتهاء الدفعة الحالية.',
    instructors: 'د/ مينا ماهر – د/ خديجة أشرف',
    instructorRoleLabel: 'المحاضرون',
    schedule: 'مدته شهر',
    description:
      'مدخل عملي ومبسط لمفاهيم الذكاء الاصطناعي وكيفية استخدام أدواته وتطبيقاته في البحث، الإنتاجية، وصناعة المحتوى.',
    track: 'tech',
    trackLabel: 'المسارات التكنولوجية والهندسية',
    imageUrl: '/src/assets/images/course_ai_basics_1795719870141.jpg',
    imageAlt: 'تصور بصري للشبكات الذكية وعقد البيانات لكورس AI Basics',
    coverTheme: 'purple',
    iconName: 'brain',
    highlights: [
      'فهم المفاهيم الأساسية للذكاء الاصطناعي وتعلم الآلة بأسلوب مبسط',
      'هندسة الأوامر (Prompt Engineering) للحصول على مخرجات دقيقة',
      'توظيف أدوات الذكاء الاصطناعي في البحث العلمي وتلخيص المصادر',
      'رفع الإنتاجية اليومية وصناعة المحتوى بصورة عملية ومنظمة',
    ],
  },
  {
    id: 'classic-control',
    title: 'كورس الكلاسيك كنترول (Classic Control)',
    category: 'course',
    categoryLabel: 'كورس',
    statusType: 'ongoing',
    statusLabel: 'جاري التنفيذ',
    lecturesStatus: 'تم شرح 3 محاضرات حتى الآن',
    remainingInfo:
      'بدأ الكورس بالفعل (مدته الإجمالية شهر واحد)، وتم شرح 3 محاضرات حتى الآن، ويتبقى نحو أسبوعين ونصف على انتهاء الدفعة الحالية.',
    instructors: 'م/ منار جمعة – د/ سماح حنفي',
    instructorRoleLabel: 'المحاضرون',
    schedule: 'مدته شهر',
    description:
      'أساسيات التحكم الآلي التقليدي في المحركات والدوائر الصناعية باستخدام الريليهات والكونتاكتورات والتايمرات والحساسات، وتصميم دوائر التحكم وحماية المعدات.',
    track: 'engineering',
    trackLabel: 'المسارات التكنولوجية والهندسية',
    imageUrl: '/src/assets/images/course_classic_control_1795719871385.jpg',
    imageAlt: 'لوحة تحكم كهربائي صناعية بالريليهات والكونتاكتورات لكورس Classic Control',
    coverTheme: 'navy',
    iconName: 'zap',
    highlights: [
      'التعرف على مكونات لوحات التحكم الصناعية وقواطع حماية المعدات',
      'تصميم دوائر القوى والتحكم للمحركات الصناعية',
      'استخدام الريليهات والكونتاكتورات والتايمرات والحساسات في التشغيل الآلي',
      'تتبع الأعطال الكهربائية واختبار دوائر التحكم عملياً',
    ],
  },
  {
    id: 'hse-workshop',
    title: 'ورشة عمل: مقدمة في السلامة والصحة المهنية',
    category: 'workshop',
    categoryLabel: 'ورشة عمل',
    statusType: 'upcoming',
    statusLabel: 'قريباً',
    lecturesStatus: 'ورشة تطبيقية',
    instructors: 'م/ محمد صابر',
    instructorRoleLabel: 'المحاضر',
    schedule: 'ورشة مكثفة – يوم واحد (جاري التجهيز)',
    description:
      'أساسيات السلامة والصحة المهنية والوقاية داخل الورش والمعامل الهندسية وتجهيز بيئة عمل آمنة.',
    track: 'safety',
    trackLabel: 'السلامة والصحة المهنية',
    imageUrl: '/src/assets/images/course_hse_safety_1795719871987.jpg',
    imageAlt: 'معدات السلامة والصحة المهنية والوقاية الهندسية لورشة HSE',
    coverTheme: 'amber',
    iconName: 'shield',
    highlights: [
      'التعرف على مخاطر بيئة العمل داخل الورش والمعامل الهندسية',
      'قواعد استخدام مهمات الوقاية الشخصية (PPE) وتجهيز بيئة عمل آمنة',
      'إجراءات الاستجابة للطوارئ والوقاية من الحرائق والحوادث الصناعية',
      'بناء ثقافة السلامة المهنية وتطبيق معاييرها في المشاريع الهندسية',
    ],
  },
];

export const CATEGORY_CARDS: CategoryCardData[] = [
  {
    id: 'cat-courses',
    title: 'الكورسات التدريبية',
    subtitle: 'برامج متكاملة وممتدة',
    description:
      'برامج تدريبية متدرجة تغطي المهارات العملية والنظرية عبر محاضرات تفاعلية ومتابعة مستمرة حتى إتمام المشروع أو التقييم.',
    href: '/courses?category=course',
    filterKey: 'course',
    accent: 'blue',
    iconName: 'book',
  },
  {
    id: 'cat-workshops',
    title: 'ورش العمل',
    subtitle: 'جلسات مكثفة وعملية',
    description:
      'ورش عمل تطبيقية قصيرة المدى تركز على مهارة محددة أو مدخل تخصصي سريع مثل السلامة والصحة المهنية (HSE) وغيرها.',
    href: '/courses?category=workshop',
    filterKey: 'workshop',
    accent: 'gold',
    iconName: 'wrench',
  },
  {
    id: 'cat-tech-eng',
    title: 'المسارات التكنولوجية والهندسية',
    subtitle: 'البرمجة، الذكاء الاصطناعي، والهندسة',
    description:
      'مسارات متخصصة تجمع بين تطوير الويب والذكاء الاصطناعي من جهة، والأنظمة الهندسية كالإلكترونيات والتحكم وميكانيكا السيارات.',
    href: '/courses?category=tech-engineering',
    filterKey: 'tech-engineering',
    accent: 'purple',
    iconName: 'layers',
  },
];

export const REGISTRATION_STEPS: RegistrationStep[] = [
  {
    number: '01',
    title: 'اختر الكورس أو الورشة المناسبة',
    description:
      'تصفح البرامج التدريبية المتاحة في الصفحة الرئيسية أو صفحة الكورسات، وراجع المواعيد والمحتوى والمحاضرين لاختيار المسار الأنسب لأهدافك.',
  },
  {
    number: '02',
    title: 'سجّل بياناتك وانتظر موافقة اللجنة',
    description:
      'أرسل طلب التسجيل في الكورس المتاح ببياناتك الأساسية، لتقوم إدارة لجنة التدريب والتطوير بمراجعة الطلب وتأكيد قبولك.',
  },
  {
    number: '03',
    title: 'انضم لجروب المتابعة واحصل على شهادتك',
    description:
      'فور قبول طلبك، يُتاح لك رابط جروب المتابعة الخاص بالدفعة داخل حسابك، وتُصدر لك شهادة إتمام رسمية بعد استيفاء الحضور والتقييم.',
  },
];
