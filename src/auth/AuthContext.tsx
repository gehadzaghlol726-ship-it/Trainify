import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { updateStudentPhone } from '../db/queries';
import { auth } from '../lib/firebase';
import { UserRole } from '../types/database';
import {
  AuthSession,
  completeGoogleRedirectSignIn,
  completeStudentOnboarding,
  loadStoredSession,
  resolveAndSyncGoogleAccount,
  saveStoredSession,
  signInAsDevRole,
  signInWithEmailPassword,
  signInWithGoogleOAuth,
  signOutTrainify,
} from './googleAuth';

interface AuthContextValue {
  session: AuthSession | null;
  loading: boolean;
  loginWithGoogle: () => Promise<AuthSession>;
  loginWithEmailPassword: (
    email: string,
    password: string
  ) => Promise<AuthSession>;
  loginAsDevRole: (role: UserRole) => Promise<AuthSession>;
  completeStudentProfile: (updates: {
    fullName: string;
    whatsappNumber: string;
    faculty: string;
  }) => Promise<AuthSession>;
  saveProfileDetails: (
    updates: {
      fullName: string;
      whatsappNumber: string;
      faculty: string;
    },
    overrideSession?: AuthSession
  ) => Promise<AuthSession>;
  updateWhatsappPhone: (whatsappNumber: string) => Promise<string>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() =>
    loadStoredSession()
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    void completeGoogleRedirectSignIn().then((redirectSession) => {
      if (active && redirectSession) {
        setSession(redirectSession);
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && firebaseUser.email) {
        const stored = loadStoredSession();
        if (
          (stored?.authMode === 'google_firebase' ||
            stored?.authMode === 'email_password') &&
          stored.user.uid === firebaseUser.uid
        ) {
          if (active) setSession(stored);
          return;
        }
        try {
          const authMode =
            firebaseUser.providerData[0]?.providerId === 'password'
              ? 'email_password'
              : 'google_firebase';
          const synced = await resolveAndSyncGoogleAccount({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName,
            authMode,
          });
          if (active) setSession(synced);
        } catch (err) {
          console.error('Failed to sync authenticated Firebase user:', err);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const loginWithGoogle = async (): Promise<AuthSession> => {
    setLoading(true);
    try {
      const nextSession = await signInWithGoogleOAuth();
      setSession(nextSession);
      return nextSession;
    } finally {
      setLoading(false);
    }
  };

  const loginWithEmailPassword = async (
    email: string,
    password: string
  ): Promise<AuthSession> => {
    setLoading(true);
    try {
      const nextSession = await signInWithEmailPassword(email, password);
      setSession(nextSession);
      return nextSession;
    } finally {
      setLoading(false);
    }
  };

  const loginAsDevRole = async (role: UserRole): Promise<AuthSession> => {
    setLoading(true);
    try {
      const nextSession = await signInAsDevRole(role);
      setSession(nextSession);
      return nextSession;
    } finally {
      setLoading(false);
    }
  };

  const completeStudentProfile = async (updates: {
    fullName: string;
    whatsappNumber: string;
    faculty: string;
  }): Promise<AuthSession> => {
    if (!session) {
      throw new Error('لا توجد جلسة نشطة لاستكمال البيانات.');
    }
    setLoading(true);
    try {
      const nextSession = await completeStudentOnboarding(session, updates);
      setSession(nextSession);
      saveStoredSession(nextSession);
      return nextSession;
    } finally {
      setLoading(false);
    }
  };

  const saveProfileDetails = async (
    updates: {
      fullName: string;
      whatsappNumber: string;
      faculty: string;
    },
    overrideSession?: AuthSession
  ): Promise<AuthSession> => {
    const targetSession = overrideSession ?? session;
    if (!targetSession) {
      throw new Error('يرجى تسجيل الدخول أولاً لحفظ البيانات.');
    }
    const nextSession = await completeStudentOnboarding(targetSession, updates);
    setSession(nextSession);
    saveStoredSession(nextSession);
    return nextSession;
  };

  const updateWhatsappPhone = async (whatsappNumber: string): Promise<string> => {
    if (!session) {
      throw new Error('يرجى تسجيل الدخول أولاً.');
    }
    const { phone } = await updateStudentPhone(session.user.uid, whatsappNumber);
    const nextSession: AuthSession = {
      ...session,
      user: {
        ...session.user,
        whatsappNumber: phone,
      },
    };
    setSession(nextSession);
    saveStoredSession(nextSession);
    return phone;
  };

  const logout = async (): Promise<void> => {
    setLoading(true);
    try {
      await signOutTrainify();
      setSession(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        loginWithGoogle,
        loginWithEmailPassword,
        loginAsDevRole,
        completeStudentProfile,
        saveProfileDetails,
        updateWhatsappPhone,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
