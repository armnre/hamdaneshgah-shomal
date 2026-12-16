// Official university forms (فرم‌های رسمی) — field definitions and workflow labels.
// The server stores each proposal's answers as JSON; this file is the single source of the form shapes.
import { Mic, GraduationCap, Presentation, MapPinned, Bus, type LucideIcon } from 'lucide-react';

export type PKind = 'seminar' | 'course' | 'exhibition' | 'visit' | 'camp';
export type PField = {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'date' | 'phone' | 'select' | 'radio' | 'multi' | 'rows' | 'files' | 'money';
  required?: boolean;
  hint?: string;
  options?: string[];
  columns?: { name: string; label: string; ltr?: boolean }[];
  maxRows?: number;
  wide?: boolean;
  suffix?: string;
  showIf?: (d: Record<string, unknown>) => boolean;
};
export type PSection = { key: string; title: string; by: string; note?: string; fields: PField[] };

const PERSON = (who: string): PField[] => [
  { name: 'fullName', label: `نام و نام خانوادگی ${who}`, type: 'text', required: true },
  { name: 'degree', label: 'مدرک تحصیلی', type: 'select', options: ['کارشناسی', 'کارشناسی ارشد', 'دکتری', 'سایر'] },
  { name: 'field', label: 'رشته و گرایش تحصیلی', type: 'text' },
  { name: 'phone', label: `شماره‌ی تماس ${who}`, type: 'phone', required: true },
  { name: 'organization', label: 'سازمان / اداره‌ی محل کار', type: 'text' },
  { name: 'jobType', label: 'نوع اشتغال', type: 'select', options: ['عضو هیئت علمی', 'مدرس مدعو', 'کارشناس سازمانی', 'صنعتگر / کارآفرین', 'آزاد', 'سایر'] },
  { name: 'orgPosition', label: 'پست سازمانی', type: 'text' },
  { name: 'workPhone', label: 'تلفن محل کار', type: 'phone' },
  { name: 'workAddress', label: 'آدرس کامل محل کار', type: 'text', wide: true },
  { name: 'bio', label: `مختصری از فعالیت‌های علمی، پژوهشی و صنعتی ${who} در راستای موضوع`, type: 'textarea', wide: true, required: true },
  { name: 'documents', label: 'پیوست مدارک (مدرک تحصیلی، سوابق، محل کار)', type: 'files', wide: true, hint: 'PDF یا تصویر — حداکثر ۱۰ فایل' },
];

const SECRETARY_BASE = (titleLabel: string, extra: PField[] = []): PField[] => [
  { name: 'title', label: titleLabel, type: 'text', required: true, wide: true },
  ...extra,
  { name: 'equipment', label: 'تجهیزات مورد نیاز', type: 'textarea', wide: true, hint: 'مثلاً ویدئوپروژکتور، سیستم صوت، میز و پایه‌ی نمایش…' },
  { name: 'startDate', label: 'تاریخ پیشنهادی برگزاری', type: 'date', required: true },
  { name: 'proposedPlace', label: 'مکان پیشنهادی', type: 'text' },
];

export const KINDS: Record<PKind, { label: string; formTitle: string; icon: LucideIcon; desc: string; pages: number; sections: PSection[] }> = {
  seminar: {
    label: 'همایش', formTitle: 'فرم پیشنهاد (پروپوزال) همایش', icon: Mic, pages: 4,
    desc: 'همایش، سمینار یا سخنرانی تخصصی با سخنران مدعو',
    sections: [
      { key: 'secretary', title: 'مشخصات همایش', by: 'دبیر انجمن', fields: [
        ...SECRETARY_BASE('عنوان کامل همایش'),
        { name: 'participants', label: 'تعداد دانشجویان شرکت‌کننده', type: 'number', suffix: 'نفر', required: true },
        { name: 'studentFee', label: 'مبلغ دریافتی از دانشجویان برای شرکت', type: 'money', suffix: 'ریال' },
        { name: 'programs', label: 'فهرست برنامه‌های همایش', type: 'rows', maxRows: 10, wide: true, columns: [{ name: 'title', label: 'عنوان برنامه' }] },
      ] },
      { key: 'speaker', title: 'مشخصات سخنران', by: 'سخنران همایش', note: 'مدارک مورد نیاز جهت تأیید مطالب این بخش پیوست شود.', fields: [
        ...PERSON('سخنران'),
        { name: 'durationHours', label: 'مدت زمان همایش', type: 'number', suffix: 'ساعت', required: true },
        { name: 'proposedFee', label: 'حق‌الزحمه‌ی پیشنهادی', type: 'money', suffix: 'ریال' },
        { name: 'topics', label: 'سرفصل‌های سخنرانی', type: 'rows', maxRows: 10, wide: true, columns: [{ name: 'title', label: 'سرفصل' }] },
      ] },
    ],
  },
  course: {
    label: 'دوره‌ی آموزشی', formTitle: 'فرم پیشنهاد (پروپوزال) دوره‌های آموزشی', icon: GraduationCap, pages: 4,
    desc: 'دوره، کارگاه یا کلاس آموزشی چندجلسه‌ای با مدرس',
    sections: [
      { key: 'secretary', title: 'مشخصات دوره', by: 'دبیر انجمن', fields: [
        ...SECRETARY_BASE('عنوان کامل دوره'),
        { name: 'participants', label: 'تعداد شرکت‌کنندگان', type: 'number', suffix: 'نفر', required: true, hint: 'فقط در صورتی که منجر به تغییر تعداد گروه‌ها نشود قابل تغییر است' },
      ] },
      { key: 'instructor', title: 'مشخصات مدرس و برنامه‌ی دوره', by: 'مدرس دوره یا کارگاه', note: 'مدارک مورد نیاز جهت تأیید مطالب این بخش پیوست شود.', fields: [
        ...PERSON('مدرس'),
        { name: 'sessions', label: 'تعداد جلسات', type: 'number', suffix: 'جلسه', required: true },
        { name: 'sessionMinutes', label: 'مدت زمان هر جلسه', type: 'number', suffix: 'دقیقه', required: true },
        { name: 'groups', label: 'تعداد گروه', type: 'number' },
        { name: 'groupCapacity', label: 'ظرفیت هر گروه', type: 'number', suffix: 'نفر' },
        { name: 'hourlyFee', label: 'حق‌الزحمه‌ی پیشنهادی به ازای هر ساعت', type: 'money', suffix: 'ریال' },
        { name: 'syllabus', label: 'فهرست مطالب هر جلسه', type: 'rows', maxRows: 20, wide: true, columns: [{ name: 'date', label: 'تاریخ', ltr: true }, { name: 'topic', label: 'مطالب' }] },
      ] },
    ],
  },
  exhibition: {
    label: 'نمایشگاه', formTitle: 'فرم پیشنهاد برگزاری نمایشگاه', icon: Presentation, pages: 3,
    desc: 'نمایشگاه دستاوردها، پوستر یا محصولات دانشجویی',
    sections: [{ key: 'secretary', title: 'مشخصات نمایشگاه', by: 'دبیر انجمن', fields: [
      ...SECRETARY_BASE('عنوان کامل نمایشگاه', [{ name: 'description', label: 'شرح مختصر نمایشگاه', type: 'textarea', wide: true }]),
    ] }],
  },
  visit: {
    label: 'بازدید', formTitle: 'فرم پیشنهاد برگزاری بازدید', icon: MapPinned, pages: 3,
    desc: 'بازدید علمی از کارخانه، شرکت، مرکز پژوهشی یا پروژه',
    sections: [{ key: 'secretary', title: 'مشخصات بازدید', by: 'دبیر انجمن', fields: [
      ...SECRETARY_BASE('عنوان کامل بازدید', [
        { name: 'destination', label: 'محل / مقصد بازدید', type: 'text', required: true },
        { name: 'participants', label: 'تعداد شرکت‌کنندگان', type: 'number', suffix: 'نفر' },
      ]),
    ] }],
  },
  camp: {
    label: 'اردو', formTitle: 'فرم درخواست مجوز اردوی دانشجویی', icon: Bus, pages: 6,
    desc: 'اردوی فرهنگی، ورزشی، علمی یا آموزشی (طبق آیین‌نامه‌ی اردوها)',
    sections: [
      { key: 'secretary', title: 'مشخصات اردو', by: 'دبیر انجمن / واحد برگزارکننده', fields: [
        { name: 'campCategory', label: 'نوع اردو', type: 'radio', required: true, options: ['فرهنگی', 'ورزشی', 'علمی', 'آموزشی'], wide: true },
        { name: 'campSubtype', label: 'زیرنوع اردوی فرهنگی', type: 'radio', options: ['زیارتی', 'هنری', 'سیاحتی', 'راهیان نور', 'جهادی', 'تشکیلاتی'], wide: true, showIf: (d) => d.campCategory === 'فرهنگی' },
        { name: 'campSubtype', label: 'زیرنوع اردوی ورزشی', type: 'radio', options: ['اعزام تیم‌های ورزشی به مسابقات', 'سایر فعالیت‌های ورزشی'], wide: true, showIf: (d) => d.campCategory === 'ورزشی' },
        { name: 'campSubtype', label: 'زیرنوع اردوی علمی', type: 'radio', options: ['شرکت در نمایشگاه و بازدیدهای تخصصی', 'کنفرانس‌ها', 'نشست‌ها و بازدیدهای علمی'], wide: true, showIf: (d) => d.campCategory === 'علمی' },
        { name: 'courseName', label: 'نام درس (طبق سرفصل نیازمند بازدید)', type: 'text', showIf: (d) => d.campCategory === 'آموزشی' },
        { name: 'title', label: 'عنوان اردو', type: 'text', required: true, wide: true },
        { name: 'days', label: 'مدت اردو', type: 'number', suffix: 'روز', required: true },
        { name: 'startDate', label: 'تاریخ برگزاری', type: 'date', required: true },
        { name: 'supervisorName', label: 'سرپرست اردو (آقای/خانم)', type: 'text', required: true },
        { name: 'supervisorPhone', label: 'شماره تماس سرپرست', type: 'phone', required: true },
        { name: 'destination', label: 'مقصد', type: 'text', required: true },
        { name: 'route', label: 'مسیر', type: 'text' },
        { name: 'vehicle', label: 'وسیله‌ی نقلیه', type: 'text', required: true },
        { name: 'accommodation', label: 'محل اقامت', type: 'text' },
        { name: 'boys', label: 'تعداد دانشجویان پسر', type: 'number', suffix: 'نفر' },
        { name: 'girls', label: 'تعداد دانشجویان دختر', type: 'number', suffix: 'نفر' },
        { name: 'funding', label: 'محل تأمین منابع مالی', type: 'text' },
        { name: 'studentFee', label: 'مبلغ دریافتی از هر دانشجو', type: 'money', suffix: 'ریال' },
        { name: 'program', label: 'جزئیات برنامه‌ی اردو', type: 'textarea', wide: true, hint: 'برنامه‌ی روزبه‌روز و فهرست عوامل اجرایی' },
        { name: 'participantsList', label: 'فهرست دانشجویان شرکت‌کننده (فرم شماره ۶)', type: 'rows', maxRows: 120, wide: true, columns: [
          { name: 'name', label: 'نام و نام خانوادگی' }, { name: 'studentNo', label: 'شماره دانشجویی', ltr: true }, { name: 'nationalId', label: 'کد ملی', ltr: true }, { name: 'faculty', label: 'دانشکده' }, { name: 'phone', label: 'تلفن', ltr: true },
        ] },
        { name: 'documents', label: 'پیوست‌ها (برنامه، بیمه، قرارداد حمل‌ونقل…)', type: 'files', wide: true },
      ] },
    ],
  },
};

export const STATUS: Record<string, { label: string; tone: string }> = {
  Draft: { label: 'پیش‌نویس', tone: 'bg-muted text-muted-foreground border-border' },
  'Group Review': { label: 'در انتظار مدیر گروه', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
  'Dean Review': { label: 'در انتظار رئیس دانشکده', tone: 'bg-yellow-50 text-yellow-800 border-yellow-200' },
  'Expert Review': { label: 'بررسی کارشناس انجمن‌ها', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
  'President Review': { label: 'در انتظار ریاست دانشگاه', tone: 'bg-violet-50 text-violet-800 border-violet-200' },
  Revision: { label: 'بازگشت برای اصلاح', tone: 'bg-orange-50 text-orange-800 border-orange-200' },
  'Security Review': { label: 'در انتظار حراست', tone: 'bg-sky-50 text-sky-800 border-sky-200' },
  'Deputy Review': { label: 'تأیید معاونت دانشجویی', tone: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  Approved: { label: 'تأیید نهایی شد', tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  Rejected: { label: 'رد شد', tone: 'bg-red-50 text-red-800 border-red-200' },
};

export const STAGE_ROLE_LABEL: Record<string, string> = {
  Secretary: 'دبیر انجمن',
  'Group Review': 'مدیر گروه آموزشی',
  'Dean Review': 'رئیس دانشکده',
  'Expert Review': 'کارشناس امور انجمن‌های علمی',
  'Security Review': 'حراست دانشگاه',
  'Deputy Review': 'معاون دانشجویی و فرهنگی',
  'President Review': 'ریاست دانشگاه',
};

export const LEVEL_LABEL: Record<string, string> = { faculty: 'دانشکده‌ای', university: 'دانشگاهی', national: 'فرادانشگاهی' };

/** Review stages by hosting level (mirrors server/src/lib/policy.ts). */
export const chainFor = (level: string) =>
  level === 'faculty' ? ['Group Review', 'Dean Review', 'Security Review']
    : level === 'national' ? ['Group Review', 'Dean Review', 'Security Review', 'Deputy Review', 'President Review']
      : ['Group Review', 'Dean Review', 'Security Review', 'Deputy Review'];

/** Full stepper: secretary + review chain. Legacy proposals (submitted before the new chain) keep the expert stage. */
export const stagesFor = (_kind: string, level = 'university', legacy = false) =>
  ['Secretary', ...(legacy ? ['Expert Review', 'Security Review', 'Deputy Review'] : chainFor(level))];

/** Fields the secretary fills for every kind: hosting level and requested budget. */
export const LEVEL_FIELDS: PField[] = [
  { name: 'level', label: 'سطح برگزاری (مطابق آیین‌نامه انجمن‌های علمی)', type: 'radio', options: ['دانشکده‌ای', 'دانشگاهی', 'فرادانشگاهی'], required: true, wide: true, hint: 'دانشکده‌ای: مجوز رئیس دانشکده · دانشگاهی: مجوز معاونت دانشجویی و فرهنگی · فرادانشگاهی: مجوز ریاست دانشگاه' },
  { name: 'budget', label: 'مبلغ حمایت درخواستی از دانشگاه', type: 'money', suffix: 'ریال' },
];

/** Fields each reviewer completes — mirrors the reviewer boxes of the paper forms. */
export function reviewFields(stage: string, kind: string): PField[] {
  if (stage === 'Group Review') return [
    { name: 'department', label: 'گروه آموزشی', type: 'text', required: true },
    { name: 'importance', label: kind === 'camp' ? 'نظر گروه / ضرورت برگزاری' : 'اهداف، اهمیت و ضرورت علمی برگزاری', type: 'textarea', wide: true, required: true },
    ...(kind === 'seminar' || kind === 'course' ? [{ name: 'approvedFee', label: kind === 'course' ? 'مبلغ پیشنهادی حق‌التدریس (به ازای هر ساعت)' : 'مبلغ پیشنهادی حق‌الزحمه‌ی سخنران', type: 'money', suffix: 'ریال' } as PField] : []),
  ];
  if (stage === 'Dean Review') return [
    { name: 'approvedPlace', label: kind === 'course' || kind === 'exhibition' ? 'شماره کلاس / سالن مصوب' : 'مکان مصوب', type: 'text' },
    { name: 'approvedTime', label: 'زمان مصوب برگزاری', type: 'text' },
    { name: 'facultyShare', label: 'سهم دانشکده از هزینه‌ها', type: 'money', suffix: 'ریال' },
  ];
  if (stage === 'President Review') return [
    { name: 'externalPartners', label: 'نهادهای همکار / مجوزهای بیرونی', type: 'textarea', wide: true },
  ];
  if (stage === 'Expert Review') {
    const common: PField[] = [
      { name: 'groupManager', label: 'نام مدیر گروه / مرکز تأییدکننده', type: 'text', hint: 'طبق امضای مدیر گروه روی نسخه‌ی کاغذی' },
      { name: 'department', label: 'گروه آموزشی', type: 'text' },
      { name: 'importance', label: kind === 'camp' ? 'نظر شورای گروه / ضرورت برگزاری' : 'اهداف، اهمیت و ضرورت برگزاری', type: 'textarea', wide: true, required: true },
    ];
    if (kind === 'exhibition' || kind === 'visit') common.push(
      { name: 'outputs', label: 'اهداف و خروجی‌ها', type: 'textarea', wide: true },
      { name: 'facilities', label: 'امکانات و تجهیزات پیشنهادی (به همراه لیست مبلغ) که از سوی دانشگاه تأمین گردد', type: 'textarea', wide: true },
    );
    if (kind === 'seminar' || kind === 'course') common.push(
      { name: 'organizerType', label: 'برگزارکننده', type: 'radio', options: ['انجمن علمی (یکی از دانشجویان دانشگاه)', 'گروه آموزشی (یکی از اساتید عضو هیئت علمی یا مدعو)', 'شرکت / مؤسسه'], wide: true },
      { name: 'feePerStudent', label: 'مبلغ دریافتی از هر دانشجو', type: 'money', suffix: 'ریال' },
      { name: 'approvedFee', label: kind === 'course' ? 'مبلغ پیشنهادی حق‌التدریس (به ازای هر ساعت)' : 'مبلغ پیشنهادی حق‌الزحمه‌ی سخنران', type: 'money', suffix: 'ریال' },
    );
    common.push(
      { name: 'dean', label: 'تأیید ریاست دانشکده (نام رئیس دانشکده)', type: 'text' },
      { name: 'approvedPlace', label: kind === 'course' || kind === 'exhibition' ? 'شماره کلاس / سالن مصوب' : 'مکان مصوب', type: 'text' },
      { name: 'approvedTime', label: 'زمان مصوب برگزاری', type: 'text' },
    );
    return common;
  }
  if (stage === 'Security Review') return [
    { name: 'clearance', label: kind === 'seminar' || kind === 'course' ? 'صلاحیت عمومی سخنران / مدرس' : 'برگزاری برنامه از نظر حراست', type: 'radio', options: ['مورد تأیید است', 'با شرایط مورد تأیید است'], required: true, wide: true },
  ];
  if (stage === 'Deputy Review') {
    const f: PField[] = [{ name: 'quality', label: 'ارزیابی کیفیت برنامه (برای رتبه‌بندی ترمی)', type: 'select', options: ['5', '4', '3', '2', '1'], hint: '۵ = عالی · ۱ = ضعیف' }];
    if (kind === 'seminar' || kind === 'course') f.push({ name: 'finalFee', label: kind === 'course' ? 'حق‌التدریس مصوب (به ازای هر ساعت)' : 'حق‌الزحمه‌ی مصوب (به ازای هر ساعت)', type: 'money', suffix: 'ریال' });
    if (kind === 'seminar' || kind === 'course') f.push({ name: 'studentShare', label: 'سهم دانشجویان شرکت‌کننده', type: 'number', suffix: 'درصد' });
    f.push({ name: 'universityShare', label: kind === 'camp' ? 'سهم دانشگاه از هزینه‌ها' : 'سهم دانشگاه در پرداخت هزینه‌ها', type: 'number', suffix: 'درصد' });
    return f;
  }
  return [];
}

// Every kind's secretary section starts with the hosting level and requested budget.
for (const def of Object.values(KINDS)) {
  const sec = def.sections.find((s) => s.key === 'secretary') ?? def.sections[0];
  if (sec && !sec.fields.some((f) => f.name === 'level')) sec.fields.unshift(...LEVEL_FIELDS);
}

export const faDigits = (v: unknown) => String(v ?? '').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
export const money = (v: unknown) => (v === undefined || v === null || v === '' ? '' : `${Number(String(v).replace(/[^\d]/g, '')).toLocaleString('fa-IR')}`);
export const proposalNo = (n: unknown) => faDigits(String(n ?? '').padStart(4, '0'));
