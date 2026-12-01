export interface SavedRegistrationProfile {
  fullName: string;
  email: string;
  whatsappNumber: string;
  faculty: string;
}

const LAST_VERIFIED_FORM_KEY = 'trainify_last_verified_form_v1';

function getUidProfileKey(uid: string): string {
  return `trainify_saved_profile_${uid}`;
}

export function readLastVerifiedForm(): SavedRegistrationProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_VERIFIED_FORM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedRegistrationProfile>;
    if (!parsed.fullName && !parsed.whatsappNumber && !parsed.email) {
      return null;
    }
    return {
      fullName: parsed.fullName || '',
      email: parsed.email || '',
      whatsappNumber: parsed.whatsappNumber || '',
      faculty: parsed.faculty || '',
    };
  } catch {
    return null;
  }
}

export function writeLastVerifiedForm(profile: SavedRegistrationProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LAST_VERIFIED_FORM_KEY,
      JSON.stringify({
        fullName: profile.fullName.trim(),
        email: profile.email.trim(),
        whatsappNumber: profile.whatsappNumber.trim(),
        faculty: profile.faculty.trim(),
      })
    );
  } catch {
    // Ignore storage quota issues safely
  }
}

export function readUidSavedProfile(
  uid: string
): Partial<SavedRegistrationProfile> | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(getUidProfileKey(uid));
    if (!raw) return null;
    return JSON.parse(raw) as Partial<SavedRegistrationProfile>;
  } catch {
    return null;
  }
}

export function writeUidSavedProfile(
  uid: string,
  profile: Partial<SavedRegistrationProfile>
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const existing = readUidSavedProfile(uid) ?? {};
    window.localStorage.setItem(
      getUidProfileKey(uid),
      JSON.stringify({
        ...existing,
        ...profile,
      })
    );
  } catch {
    // Ignore storage quota issues safely
  }
}
