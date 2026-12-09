import type {
  BackdropPose,
  PageId,
  PortfolioItem,
  SiteContent,
  SitePageConfig,
} from '../types/cms.ts';

export type {PageId, PortfolioItem, SiteContent, SitePageConfig};

export const DEFAULT_SITE_PAGES: SitePageConfig[] = [
  {id: 'home', navLabel: 'الرئيسية', kind: 'builtin', visible: true},
  {id: 'designs', navLabel: 'التصاميم', kind: 'builtin', visible: false},
  {id: 'software', navLabel: 'البرامج', kind: 'builtin', visible: false},
  {id: 'apps', navLabel: 'التطبيقات', kind: 'builtin', visible: false},
  {id: 'about', navLabel: 'عن المبرمج', kind: 'builtin', visible: true},
  {id: 'entertainment', navLabel: 'ترفيه', kind: 'builtin', visible: true},
  {id: 'contact', navLabel: 'الاتصال', kind: 'builtin', visible: true},
];

export const DEFAULT_CUSTOM_PAGE_POSE: BackdropPose = {
  x: -22,
  y: -14,
  scale: 1.18,
  rotate: 0.45,
  blur: 1.5,
  tintColor: 'rgba(14, 26, 52, 0.20)',
};

export const PAGE_BACKDROP_POSES: Record<string, BackdropPose> = {
  home: {
    x: 0,
    y: 0,
    scale: 1.14,
    rotate: 0,
    blur: 0,
    tintColor: 'rgba(12, 24, 48, 0.16)',
  },
  designs: {
    x: -42,
    y: -22,
    scale: 1.22,
    rotate: -0.7,
    blur: 1.5,
    tintColor: 'rgba(34, 24, 18, 0.22)',
  },
  software: {
    x: 40,
    y: -18,
    scale: 1.24,
    rotate: 0.65,
    blur: 1,
    tintColor: 'rgba(10, 22, 44, 0.24)',
  },
  apps: {
    x: -28,
    y: 26,
    scale: 1.2,
    rotate: 0.5,
    blur: 1.5,
    tintColor: 'rgba(16, 28, 42, 0.22)',
  },
  about: {
    x: 32,
    y: 20,
    scale: 1.18,
    rotate: -0.5,
    blur: 2,
    tintColor: 'rgba(24, 22, 20, 0.24)',
  },
  entertainment: {
    x: -24,
    y: -16,
    scale: 1.19,
    rotate: 0.4,
    blur: 2,
    tintColor: 'rgba(10, 20, 38, 0.28)',
  },
  contact: {
    x: 0,
    y: -30,
    scale: 1.17,
    rotate: 0,
    blur: 2,
    tintColor: 'rgba(8, 16, 32, 0.28)',
  },
};

export const DEFAULT_PROJECTS: PortfolioItem[] = [
  {
    id: 'des-1',
    section: 'designs',
    category: 'أنظمة التصميم',
    title: 'نظام تصميم الواجهات المعماري — أفق',
    subtitle: 'منظومة مكونات مرنة متوافقة مع اللغة العربية والكتابة من اليمين لليسار',
    year: '2026',
    client: 'شركة أفق للحلول الرقمية',
    image: '/src/assets/images/showcase_ui_designs_1796104868653.jpg',
    visualType: 'image',
    accentTone: 'amber',
    featured: true,
    summary:
      'تصميم وبناء مكتبة مكونات متكاملة تضم أكثر من 90 عنصر واجهة، مع تدرج لوني محسوب ومعايير وصول واضحة تدعم الوضعين الداكن والفاتح.',
    deliverables: [
      'دليل الخطوط العربية والمسافات الشبكية',
      'مكتبة مكونات تفاعلية في Figma و React',
      'توثيق كامل لحالات التفاعل والاستجابة',
    ],
    stack: ['Figma', 'Design Tokens', 'Tailwind CSS', 'Storybook'],
    outcome: 'تسريع وتيرة إطلاق الواجهات الجديدة بنسبة 45% عبر فرق التطوير.',
  },
  {
    id: 'des-2',
    section: 'designs',
    category: 'واجهات المستخدم',
    title: 'منصة التحليلات التنفيذية — مدار',
    subtitle: 'تصميم لوحة قيادة مالية تركز على وضوح الأرقام وسرعة القراءة',
    year: '2025',
    client: 'مجموعة مدار للاستثمار',
    visualType: 'ui-grid',
    accentTone: 'blue',
    summary:
      'إعادة صياغة تجربة المستخدم لمنصة تقارير مالية معقدة، وتحويل الجداول الكثيفة إلى لوحات قراءة متزنة بدون تشويش بصري.',
    deliverables: [
      'بحث تجربة المستخدم وهيكلة المعلومات',
      'نماذج أولية تفاعلية عالية الدقة',
      'مخططات بيانات مخصصة للعرض العربي',
    ],
    stack: ['Figma', 'Prototyping', 'Data Visualization', 'CSS Grid'],
    outcome: 'انخفاض زمن الوصول للتقارير اليومية لدى المدراء بنسبة 38%.',
  },
  {
    id: 'des-3',
    section: 'designs',
    category: 'الهوية البصرية',
    title: 'هوية وتجربة استوديو رواق الهندسي',
    subtitle: 'هوية رقمية هادئة وموقع تعريفي يعكس الدقة المعمارية',
    year: '2025',
    client: 'استوديو رواق',
    visualType: 'ui-grid',
    accentTone: 'slate',
    summary:
      'ابتكار هوية بصرية كاملة بدءاً من الشعار والخطوط المخصصة وصولاً إلى بوابة عرض المشاريع المعمارية بتأثيرات زجاجية متزنة.',
    deliverables: [
      'الشعار والهوية البصرية المتكاملة',
      'واجهة عرض المشاريع المعمارية',
      'معايير التصوير والإخراج الرقمي',
    ],
    stack: ['Brand Identity', 'UI Direction', 'Motion Specs', 'Typography'],
    outcome: 'ارتفاع طلبات الاستشارات عبر الموقع بنسبة 62% خلال أول 4 أشهر.',
  },
  {
    id: 'des-4',
    section: 'designs',
    category: 'واجهات المستخدم',
    title: 'بوابة التعليم التفاعلي — بيان',
    subtitle: 'تجربة قراءة وتعلم خالية من المشتتات للدورات التقنية',
    year: '2024',
    client: 'أكاديمية بيان',
    visualType: 'ui-grid',
    accentTone: 'amber',
    summary:
      'تصميم واجهة تعليمية تمنح المتعلم تركيزاً كاملاً على المحتوى والتمارين البرمجية مع تتبع واضح للتقدم.',
    deliverables: [
      'تجربة مشغل الدروس والمحرر التفاعلي',
      'صفحات المسارات والاختبارات',
      'تصميم متجاوب للأجهزة اللوحية والهواتف',
    ],
    stack: ['UX Research', 'UI Architecture', 'Accessibility', 'Figma'],
    outcome: 'زيادة معدل إتمام الدورات التدريبية من 41% إلى 74%.',
  },
  {
    id: 'soft-1',
    section: 'software',
    category: 'أنظمة المؤسسات',
    title: 'منظومة الراصد لإدارة الموارد والمحاسبة',
    subtitle: 'برنامج متكامل لإدارة الفروع، المخازن، والقيود المحاسبية الفورية',
    year: '2026',
    client: 'شركات التوزيع الإقليمية',
    image: '/src/assets/images/showcase_desktop_software_1796104868582.jpg',
    visualType: 'image',
    accentTone: 'blue',
    featured: true,
    summary:
      'برنامج سطح مكتب وسحابة هجينة يتيح للشركات متابعة المخزون، الفواتير الضريبية، وحركة النقدية في الزمن الحقيقي حتى مع انقطاع الاتصال المؤقت.',
    deliverables: [
      'محرك مزامنة محلي سحابي يعمل دون انقطاع',
      'نظام صلاحيات دقيق متعدد المستويات',
      'مولد تقارير مالية وتصدير PDF و Excel فوري',
    ],
    stack: ['TypeScript', 'Electron', 'Node.js', 'PostgreSQL'],
    outcome: 'يخدم حالياً أكثر من 180 نقطة بيع وفرع تجاري باستقرار يومي 99.9%.',
  },
  {
    id: 'soft-2',
    section: 'software',
    category: 'أدوات سطح المكتب',
    title: 'عيادتي برو — نظام إدارة المجمعات الطبية',
    subtitle: 'جدولة المواعيد، الملف الطبي الإلكتروني، وأرشفة الأشعة والتحاليل',
    year: '2025',
    client: 'مجمعات طبية تخصصية',
    visualType: 'architecture',
    accentTone: 'slate',
    summary:
      'حل برمجي مكتبي سريع الاستجابة لإدارة الاستقبال، سجل المرضى، الوصفات الطبية المطبوعة، ومحاسبة الأطباء والنسب.',
    deliverables: [
      'واجهة طبيب سريعة لا تتطلب سوى نقرات معدودة',
      'أرشفة مشفرة لملفات المرضى والصور الطبية',
      'نظام إشعارات وتنبيهات المواعيد',
    ],
    stack: ['C#', '.NET 8', 'SQL Server', 'WPF'],
    outcome: 'تقليص زمن تسجيل المريض وإصدار الوصفة إلى أقل من 40 ثانية.',
  },
  {
    id: 'soft-3',
    section: 'software',
    category: 'منصات الويب',
    title: 'منصة وثاق لإدارة العقود والأرشفة الذكية',
    subtitle: 'بوابة ويب مؤسسية لتوثيق العقود ومتابعة تواريخ الاستحقاق',
    year: '2025',
    client: 'مكاتب استشارية وقانونية',
    visualType: 'architecture',
    accentTone: 'amber',
    summary:
      'منصة ويب عالية الأمان لحفظ العقود، البحث النصي الكامل داخل الوثائق العربية، وإرسال تنبيهات الاستحقاق والتجديد التلقائي.',
    deliverables: [
      'محرك فهرسة وبحث سريع للنصوص العربية',
      'سجل تدقيق كامل لكل تعديل أو معاينة',
      'توقيع واعتماد إلكتروني متعدد الخطوات',
    ],
    stack: ['React', 'TypeScript', 'Express', 'PostgreSQL'],
    outcome: 'أرشفة أكثر من 40 ألف وثيقة مع استرجاع فوري في أجزاء من الثانية.',
  },
  {
    id: 'soft-4',
    section: 'software',
    category: 'أدوات سطح المكتب',
    title: 'أداة تدفق لأتمتة النسخ الاحتياطي والبيانات',
    subtitle: 'برنامج خفيف لجدولة النسخ الاحتياطي المشفر ومراقبة الخوادم',
    year: '2024',
    client: 'فرق البنية التحتية',
    visualType: 'architecture',
    accentTone: 'blue',
    summary:
      'أداة مخصصة لمدراء الأنظمة لجدولة النسخ التفاضلي، ضغط قواعد البيانات، والتحقق التلقائي من سلامة النسخ قبل حفظها.',
    deliverables: [
      'تشفير AES-256 قبل الرفع السحابي',
      'واجهة سطر أوامر وواجهة رسومية موحدة',
      'تقارير فحص سلامة البيانات الدورية',
    ],
    stack: ['Rust', 'Tauri', 'SQLite', 'React'],
    outcome: 'توفير 65% من مساحة التخزين السحابي عبر الخوارزميات التفاضلية.',
  },
  {
    id: 'app-1',
    section: 'apps',
    category: 'تطبيقات مالية',
    title: 'تطبيق خزينة لإدارة المصروفات والادخار',
    subtitle: 'تجربة هاتفية ذكية لمتابعة الميزانية الشخصية والأهداف المالية',
    year: '2026',
    client: 'إصدار مستقل',
    image: '/src/assets/images/showcase_mobile_apps_1796104868891.jpg',
    visualType: 'image',
    accentTone: 'blue',
    featured: true,
    summary:
      'تطبيق جوال مصمم بعناية لتصنيف المصروفات اليومية، تحليل أنماط الإنفاق الشهرية، وتنظيم الالتزامات والأقساط بتجربة عربية سلسة.',
    deliverables: [
      'تطبيق أصيل لنظامي iOS و Android',
      'مزامنة مشفرة وحفظ محلي فوري',
      'رسوم بيانية تفاعلية للميزانية الشهرية',
    ],
    stack: ['React Native', 'TypeScript', 'SQLite', 'Reanimated'],
    outcome: 'تقييم 4.8 نجوم مع أكثر من 25 ألف مستخدم نشط شهرياً.',
  },
  {
    id: 'app-2',
    section: 'apps',
    category: 'تطبيقات خدمية',
    title: 'تطبيق مرسال للتوصيل والخدمات اللوجستية',
    subtitle: 'تطبيق السائق والعميل مع تتبع مسار الطلبات وتحديث الحالة',
    year: '2025',
    client: 'شركة مرسال للنقل السريع',
    visualType: 'mobile-ui',
    accentTone: 'amber',
    summary:
      'منظومة تطبيقات متكاملة تربط التاجر والسائق والعميل في دورة طلب واضحة مع توزيع ذكي للشحنات وإثبات التسليم الرقمي.',
    deliverables: [
      'تطبيق العميل لمتابعة الشحنة لحظة بلحظة',
      'تطبيق المندوب مع وضع استهلاك البطارية المنخفض',
      'واجهة برمجية سريعة لمعالجة آلاف الطلبات',
    ],
    stack: ['Flutter', 'Dart', 'Node.js', 'WebSockets'],
    outcome: 'رفع كفاءة تسليم الطلبات اليومية بنسبة 34% لكل مندوب.',
  },
  {
    id: 'app-3',
    section: 'apps',
    category: 'iOS & Android',
    title: 'تطبيق رفيق لإدارة المهام والتركيز',
    subtitle: 'مفكرة عمل يومية مبنية على جلسات التركيز العميق وتقسيم المشاريع',
    year: '2025',
    client: 'مبادرة الإنتاجية الرقمية',
    visualType: 'mobile-ui',
    accentTone: 'slate',
    summary:
      'تطبيق خفيف وسريع يساعد المبرمجين وصناع المحتوى على ترتيب أولوياتهم اليومية وربط كل مهمة بمدة زمنية محددة.',
    deliverables: [
      'إيماءات سريعة لإضافة وجدولة المهام',
      'وضع العمل دون اتصال ومزامنة لاحقة',
      'ودجت للشاشة الرئيسية لمتابعة مهام اليوم',
    ],
    stack: ['React Native', 'Expo', 'TypeScript', 'Zustand'],
    outcome: 'اختير ضمن أبرز تطبيقات الإنتاجية العربية لعام 2025.',
  },
  {
    id: 'app-4',
    section: 'apps',
    category: 'تطبيقات خدمية',
    title: 'تطبيق سند للصيانة المنزلية الفورية',
    subtitle: 'حجز الفنيين المعتمدين مع تسعير شفاف وتقييم موثق',
    year: '2024',
    client: 'منصة سند للخدمات',
    visualType: 'mobile-ui',
    accentTone: 'blue',
    summary:
      'تطبيق يسهل على أصحاب المنازل طلب خدمات الصيانة الكهربائية والصحية والتكييف مع معرفة التكلفة المبدئية قبل الزيارة.',
    deliverables: [
      'نظام حجز فوري حسب التخصص والحي',
      'محفظة إلكترونية وفواتير رقمية موثقة',
      'دردشة مباشرة ومشاركة صور العطل',
    ],
    stack: ['Flutter', 'REST API', 'Firebase Auth', 'TypeScript'],
    outcome: 'تنفيذ أكثر من 14 ألف طلب صيانة مكتمل خلال العام الأول.',
  },
];

export const DEFAULT_SITE_CONTENT: SiteContent = {
  brandName: 'نبيل الخفاجي',
  backdropImage: '/src/assets/images/male_programmer_workspace_1796637800876.jpg',
  portraitImage: '/assets/aistudio/Nabel_logo_2b3305ee.png',
  pages: DEFAULT_SITE_PAGES,
  customPages: [],
  home: {
    kicker: 'مبرمج ومطور تطبيقات ومصمم واجهات',
    headline: 'برمجة الأنظمة وتطوير التطبيقات بدقة المبرمج وحس المصمم',
    lead: 'أبني حلولاً برمجية متكاملة تجمع بين متانة الكود، سرعة الأداء، وبساطة التجربة البصرية. استكشف أعمال نبيل الخفاجي في تصميم الواجهات، تطوير البرامج المكتبية، وبناء التطبيقات الذكية.',
    primaryCta: 'استكشف البرامج والأعمال',
    secondaryCta: 'نبذة عن نبيل الخفاجي',
    marqueeText:
      'تصميم الواجهات وتجربة المستخدم · تطوير برامج سطح المكتب · بناء تطبيقات الهواتف · معمارية الويب الحديثة · نبيل الخفاجي',
    metrics: [
      {value: '+8', label: 'سنوات في البرمجة وتطوير الأنظمة'},
      {value: '+45', label: 'برنامجاً وتطبيقاً منجزاً'},
      {value: '3', label: 'تخصصات: تصميم، برامج، تطبيقات'},
      {value: '99.9%', label: 'استقرار الأنظمة التشغيلية'},
    ],
    topics: [
      {
        id: 'designs',
        title: 'التصاميم والواجهات',
        subtitle: 'أنظمة تصميم معمارية، هويات رقمية، وتجارب مستخدم عربية متزنة.',
        meta: 'Figma · Design Systems · UI/UX',
      },
      {
        id: 'software',
        title: 'البرامج والأنظمة',
        subtitle: 'برامج سطح مكتب ومنصات ويب مؤسسية للمحاسبة وإدارة الموارد.',
        meta: 'TypeScript · Electron · PostgreSQL',
      },
      {
        id: 'apps',
        title: 'تطبيقات الهواتف',
        subtitle: 'تطبيقات iOS و Android سريعة الاستجابة بواجهات زجاجية عصرية.',
        meta: 'React Native · Flutter · Offline Sync',
      },
    ],
  },
  designsHeader: {
    kicker: 'قسم التصاميم',
    title: 'تصميم الواجهات والهويات البصرية',
    description:
      'مجموعة مختارة من أنظمة التصميم، لوحات القيادة، والواجهات التفاعلية المبنية على وضوح التباين وجمال الطباعة العربية.',
  },
  softwareHeader: {
    kicker: 'قسم البرامج',
    title: 'برامج سطح المكتب ومنصات المؤسسات',
    description:
      'أنظمة برمجية متكاملة للمحاسبة، العيادات، الأرشفة الذكية، وأتمتة البيانات مصممة للأداء العالي والاستقرار اليومي.',
  },
  appsHeader: {
    kicker: 'قسم التطبيقات',
    title: 'تطبيقات الهواتف والمنصات الذكية',
    description:
      'تطبيقات متكاملة لنظامي iOS و Android تركز على سرعة الإنجاز، العمل دون اتصال، وسلاسة التجربة اليومية.',
  },
  about: {
    kicker: 'عن المبرمج',
    title: 'نبيل الخفاجي — مبرمج ومطور تطبيقات ومصمم واجهات',
    role: 'مبرمج ومطور تطبيقات ومصمم واجهات',
    location: 'بغداد · العمل عن بُعد مع العملاء عالمياً',
    bioParagraphs: [
      'اسمي نبيل الخفاجي، مبرمج ومصمم تجارب رقمية شغوف بتحويل الأفكار المعقدة إلى برامج وتطبيقات واضحة وسريعة الاستخدام. أؤمن بأن البرمجية الناجحة تبدأ بفهم حقيقي لاحتياج المستخدم قبل كتابة السطر الأول من الكود.',
      'على مدار أكثر من ثماني سنوات، عملت على تطوير أنظمة سطح المكتب المؤسسية، منصات الويب التفاعلية، وتطبيقات الهواتف الذكية، مع اهتمام خاص بتصميم الواجهات العربية الحديثة وتفاصيل الحركة الهادئة التي تمنح المستخدم شعوراً بالثقة والاحترافية.',
    ],
    timeline: [
      {
        period: '2023 — الآن',
        title: 'مبرمج مستقل ومطور حلول تقنية',
        detail:
          'تصميم وتطوير الأنظمة المخصصة، تطبيقات الهواتف، وهويات الواجهات للشركات الناشئة والمؤسسات.',
      },
      {
        period: '2020 — 2023',
        title: 'قائد فريق تطوير التطبيقات والواجهات',
        detail:
          'الإشراف على معمارية الأنظمة السحابية وبناء أنظمة تصميم موحدة لعدة منتجات تجارية ومالية.',
      },
      {
        period: '2018 — 2020',
        title: 'مطور برامج سطح المكتب والويب المتكاملة',
        detail:
          'بناء أنظمة المحاسبة وإدارة الموارد وقواعد البيانات المحلية للمؤسسات المتوسطة والكبيرة.',
      },
    ],
    capabilities: [
      {
        area: 'تطوير الويب والواجهات',
        items: [
          'React & TypeScript',
          'Next.js & Vite',
          'Tailwind CSS',
          'Motion & Interactive UI',
        ],
      },
      {
        area: 'تطبيقات الهواتف الذكية',
        items: [
          'React Native',
          'Flutter & Dart',
          'Offline-First Sync',
          'iOS & Android Deployment',
        ],
      },
      {
        area: 'برامج سطح المكتب والخوادم',
        items: [
          'Node.js & Express',
          'Electron & Tauri',
          'PostgreSQL & SQLite',
          'REST & WebSocket APIs',
        ],
      },
      {
        area: 'التصميم وتجربة المستخدم',
        items: [
          'Figma Design Systems',
          'Arabic RTL Typography',
          'Glassmorphic Visual Direction',
          'Interactive Prototyping',
        ],
      },
    ],
  },
  contact: {
    kicker: 'صفحة الاتصال',
    title: 'تواصل مع نبيل الخفاجي',
    description:
      'أرسل تفاصيل فكرتك أو مشروعك البرمجي، وسأعود إليك بخطة عمل واضحة وتقدير زمني وتقني مناسب.',
    email: '3raq.ai@gmail.com',
    location: 'بغداد · العمل عن بُعد مع العملاء عالمياً',
    workflowSteps: [
      '01. جلسة تحليل المتطلبات وتحديد المعمارية المناسبة',
      '02. تصميم النماذج الأولية واعتماد التجربة البصرية',
      '03. التطوير البرمجي المرحلي مع معاينة مستمرة',
      '04. الاختبار، النشر، والدعم الفني بعد الإطلاق',
    ],
    socialLinks: [
      {id: 'lnk-github', label: 'GitHub', url: 'https://github.com/3raqai-beep'},
      {id: 'lnk-linkedin', label: 'LinkedIn', url: 'https://linkedin.com'},
    ],
  },
  projects: DEFAULT_PROJECTS,
};
