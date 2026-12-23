import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type MultiFactorResolver,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { ADMIN_EMAIL, auth, db, testConnection } from '../lib/firebase';
import type { UserProfile } from '../lib/types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  mfaResolver: MultiFactorResolver | null;
  setMfaResolver: (resolver: MultiFactorResolver | null) => void;
  loginWithGoogle: () => Promise<User>;
  loginWithEmail: (email: string, password: string) => Promise<User>;
  registerWithEmail: (displayName: string, email: string, password: string) => Promise<User>;
  resendVerificationEmail: () => Promise<void>;
  sendResetPassword: (email: string) => Promise<void>;
  refreshUser: () => Promise<User | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function syncUserProfile(firebaseUser: User): Promise<UserProfile | null> {
  if (!firebaseUser.email) return null;
  const userRef = doc(db, 'users', firebaseUser.uid);

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const displayName = (
        firebaseUser.displayName?.trim() ||
        firebaseUser.email.split('@')[0] ||
        'Người dùng'
      ).slice(0, 120);

      const payload: Record<string, unknown> = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (firebaseUser.photoURL && firebaseUser.photoURL.length <= 500) {
        payload.photoURL = firebaseUser.photoURL;
      }
      await setDoc(userRef, payload);
      return {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName,
        photoURL: firebaseUser.photoURL ?? undefined,
        createdAt: null,
        updatedAt: null,
      };
    } else {
      const data = snap.data() as UserProfile;
      const latestDisplay = firebaseUser.displayName?.trim();
      if (latestDisplay && latestDisplay !== data.displayName && latestDisplay.length <= 120) {
        await updateDoc(userRef, {
          displayName: latestDisplay,
          updatedAt: serverTimestamp(),
        });
      }
      return {
        ...data,
        displayName: latestDisplay || data.displayName,
      };
    }
  } catch (err) {
    console.warn('Unable to sync user profile:', err);
    return null;
  }
}

async function checkAdminStatus(firebaseUser: User): Promise<boolean> {
  if (
    firebaseUser.emailVerified &&
    firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  ) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [mfaResolver, setMfaResolver] = useState<MultiFactorResolver | null>(null);

  useEffect(() => {
    void testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const [adminFlag, syncedProfile] = await Promise.all([
          checkAdminStatus(nextUser),
          syncUserProfile(nextUser),
        ]);
        setIsAdmin(adminFlag);
        setProfile(syncedProfile);
      } else {
        setIsAdmin(false);
        setProfile(null);
      }
      setAuthReady(true);
    });

    return unsubscribe;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, provider);
    return result.user;
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const result = await signInWithEmailAndPassword(auth, email.trim(), password);
    return result.user;
  }, []);

  const registerWithEmail = useCallback(
    async (displayName: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = displayName.trim().slice(0, 120);
      await updateProfile(cred.user, { displayName: cleanName });
      await sendEmailVerification(cred.user);
      await syncUserProfile(cred.user);
      setUser(auth.currentUser);
      return cred.user;
    },
    []
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) {
      throw new Error('Không tìm thấy tài khoản đang đăng nhập.');
    }
    await sendEmailVerification(auth.currentUser);
  }, []);

  const sendResetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) return null;
    await reload(auth.currentUser);
    const refreshed = auth.currentUser;
    // Force refresh ID token so email_verified claim updates immediately
    await refreshed.getIdToken(true);
    setUser(refreshed);
    const [adminFlag, syncedProfile] = await Promise.all([
      checkAdminStatus(refreshed),
      syncUserProfile(refreshed),
    ]);
    setIsAdmin(adminFlag);
    setProfile(syncedProfile);
    return refreshed;
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setMfaResolver(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        mfaResolver,
        setMfaResolver,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resendVerificationEmail,
        sendResetPassword,
        refreshUser,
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
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
