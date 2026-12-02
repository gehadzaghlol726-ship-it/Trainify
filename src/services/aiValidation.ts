export interface RegistrationValidationInput {
  fullName: string;
  email?: string;
  whatsappNumber: string;
  faculty?: string;
  notes?: string;
  courseTitle?: string;
}

export interface ValidationFieldIssue {
  field: string;
  message: string;
}

export interface RegistrationValidationResult {
  approved: boolean;
  isValid: boolean;
  isSafe: boolean;
  summaryAr: string;
  fieldIssues: ValidationFieldIssue[];
}

const UNSAFE_INPUT_PATTERNS: RegExp[] = [
  /<\s*script\b/i,
  /<\/\s*script\s*>/i,
  /\bon(?:error|load|click|mouseover|focus|submit)\s*=/i,
  /javascript\s*:/i,
  /data\s*:\s*text\/html/i,
  /<\s*iframe\b/i,
  /<\s*svg\b[^>]*\bon/i,
  /\b(?:union\s+select|drop\s+table|delete\s+from|insert\s+into)\b/i,
  /(?:--|\bOR\b\s+1\s*=\s*1|\bAND\b\s+1\s*=\s*1)/i,
  /\{\s*"\$(?:gt|gte|lt|lte|ne|in|nin|where|regex)"/i,
  /ignore\s+(?:all\s+)?previous\s+instructions/i,
  /system\s+prompt/i,
];

function isFakePhoneDigits(digits: string): boolean {
  if (/^(\d)\1+$/.test(digits)) return true;
  if (
    digits.includes('0123456789') ||
    digits.includes('1234567890') ||
    digits.includes('01000000000') ||
    digits.includes('01111111111') ||
    digits.includes('01222222222') ||
    digits.includes('01555555555')
  ) {
    return true;
  }
  return false;
}

function runClientFallbackValidation(
  input: RegistrationValidationInput
): RegistrationValidationResult {
  const issues: ValidationFieldIssue[] = [];
  let isSafe = true;

  const fullName = (input.fullName || '').trim();
  const email = (input.email || '').trim();
  const whatsapp = (input.whatsappNumber || '').trim();
  const faculty = (input.faculty || '').trim();
  const notes = (input.notes || '').trim();

  const securityFields: Array<[string, string, string]> = [
    ['fullName', fullName, 'الاسم الكامل'],
    ['email', email, 'البريد الإلكتروني'],
    ['whatsappNumber', whatsapp, 'رقم الواتساب'],
    ['faculty', faculty, 'الكلية / القسم'],
    ['notes', notes, 'الملاحظات'],
  ];

  for (const [field, value, label] of securityFields) {
    if (!value) continue;
    if (UNSAFE_INPUT_PATTERNS.some((pattern) => pattern.test(value))) {
      isSafe = false;
      issues.push({
        field,
        message: `تم رصد رموز أو أنماط غير آمنة في حقل ${label}. يرجى إدخال نص عادي فقط.`,
      });
    }
  }

  const nameLettersOnly = fullName.replace(/[^a-zA-Z\u0600-\u06FF\s]/g, '').trim();
  const nameWords = nameLettersOnly.split(/\s+/).filter(Boolean);
  if (
    nameLettersOnly.length < 4 ||
    nameWords.length < 2 ||
    /^(?:test|asdf|qwer|admin|user|aaa+|xxx+)/i.test(nameLettersOnly)
  ) {
    issues.push({
      field: 'fullName',
      message: 'يرجى إدخال الاسم الثنائي أو الثلاثي الحقيقي بشكل صحيح.',
    });
  }

  if (email) {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    if (!emailOk) {
      issues.push({
        field: 'email',
        message: 'صيغة البريد الإلكتروني غير صحيحة.',
      });
    }
  }

  const cleanPhone = whatsapp.replace(/[\s\-()]/g, '');
  const phoneDigits = cleanPhone.replace(/\D/g, '');
  const isEgyptianMobile = /^(?:\+?2)?01[0125]\d{8}$/.test(cleanPhone);
  const isIntlMobile = /^\+\d{9,15}$/.test(cleanPhone);
  if ((!isEgyptianMobile && !isIntlMobile) || isFakePhoneDigits(phoneDigits)) {
    issues.push({
      field: 'whatsappNumber',
      message:
        'يرجى إدخال رقم واتساب مصري صحيح (11 رقماً يبدأ بـ 010/011/012/015) أو رقم دولي صحيح.',
    });
  }

  if (faculty && faculty.length < 2) {
    issues.push({
      field: 'faculty',
      message: 'يرجى إدخال اسم الكلية أو التخصص بشكل واضح.',
    });
  }

  const isValid = issues.length === 0;
  const approved = isSafe && isValid;

  return {
    approved,
    isValid,
    isSafe,
    summaryAr: approved
      ? 'تم فحص البيانات والتأكد من صحتها وأمانها وجاهزيتها للتسجيل.'
      : !isSafe
        ? 'تم رفض البيانات لاحتوائها على رموز أو أنماط غير آمنة.'
        : 'يرجى مراجعة الحقول الموضحة بالأسفل والتأكد من صحة البيانات.',
    fieldIssues: issues,
  };
}

export async function validateRegistrationWithAI(
  input: RegistrationValidationInput
): Promise<RegistrationValidationResult> {
  let response: Response;
  try {
    response = await fetch('/api/validate-registration', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
    return runClientFallbackValidation(input);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    // Static hosts (e.g. Cloudflare Pages) return HTML 200/404 for unknown /api routes
    return runClientFallbackValidation(input);
  }

  let data: Partial<RegistrationValidationResult> & { error?: string };
  try {
    data = (await response.json()) as Partial<RegistrationValidationResult> & {
      error?: string;
    };
  } catch {
    return runClientFallbackValidation(input);
  }

  if (!response.ok) {
    if (
      response.status === 400 &&
      typeof data.summaryAr === 'string' &&
      Array.isArray(data.fieldIssues)
    ) {
      return {
        approved: false,
        isValid: Boolean(data.isValid),
        isSafe: data.isSafe ?? true,
        summaryAr: data.summaryAr,
        fieldIssues: data.fieldIssues,
      };
    }

    if (
      response.status === 404 ||
      response.status === 405 ||
      response.status === 502 ||
      response.status === 503
    ) {
      return runClientFallbackValidation(input);
    }

    throw new Error(
      data.error || 'تعذّر الاتصال بخدمة التحقق بالذكاء الاصطناعي حالياً.'
    );
  }

  return {
    approved: Boolean(data.approved),
    isValid: Boolean(data.isValid),
    isSafe: Boolean(data.isSafe),
    summaryAr: data.summaryAr || 'تم فحص البيانات بنجاح.',
    fieldIssues: Array.isArray(data.fieldIssues) ? data.fieldIssues : [],
  };
}
