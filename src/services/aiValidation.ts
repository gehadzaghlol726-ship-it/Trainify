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

export async function validateRegistrationWithAI(
  input: RegistrationValidationInput
): Promise<RegistrationValidationResult> {
  const response = await fetch('/api/validate-registration', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  const data = (await response.json()) as Partial<RegistrationValidationResult> & {
    error?: string;
  };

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
    throw new Error(
      data.error || 'تعذّر الاتصال بخدمة التحقق بالذكاء الاصطناعي حالياً.'
    );
  }

  return {
    approved: Boolean(data.approved),
    isValid: Boolean(data.isValid),
    isSafe: Boolean(data.isSafe),
    summaryAr:
      data.summaryAr ||
      'تم فحص البيانات بالذكاء الاصطناعي بنجاح.',
    fieldIssues: Array.isArray(data.fieldIssues) ? data.fieldIssues : [],
  };
}
