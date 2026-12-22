import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { truncate } from '../lib/utils';
import { APP_IDENTITY, UserProfile } from '../types';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateUserProfile: (patch: { displayName?: string; phone?: string; photoURL?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const loadOrCreateProfile = useCallback(async (user: User) => {
    const isBootstrap =
      Boolean(user.emailVerified) &&
      (user.email || '').toLowerCase() === APP_IDENTITY.bootstrapAdminEmail.toLowerCase();

    let adminFlag = isBootstrap;
    if (!adminFlag && user.emailVerified) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        if (adminSnap.exists()) adminFlag = true;
      } catch {
        // Non-admin or rules denied lookup
      }
    }
    setIsAdmin(adminFlag);

    const userRef = doc(db, 'users', user.uid);
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const existing = snap.data() as UserProfile;
        setProfile(existing);
        return;
      }
      const newProfile = {
        uid: user.uid,
        displayName: truncate(user.displayName || user.email?.split('@')[0] || 'Student', 120),
        email: truncate(user.email || '', 200),
        phone: '',
        photoURL: user.photoURL && user.photoURL.startsWith('https://') ? user.photoURL.slice(0, 1000) : '',
        role: adminFlag ? 'admin' : 'student',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, newProfile);
      const saved = await getDoc(userRef);
      if (saved.exists()) {
        setProfile(saved.data() as UserProfile);
      }
    } catch (err) {
      // Do not break boot on transient offline error; report structured info
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await loadOrCreateProfile(user);
        } catch (err) {
          console.error('Profile sync error:', err);
        }
      } else {
        setProfile(null);
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadOrCreateProfile]);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: truncate(name, 120) });
    }
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // verification email optional if sender quota hit
    }
    await loadOrCreateProfile(cred.user);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    await signOut(auth);
  };

  const refreshProfile = async () => {
    if (!auth.currentUser) return;
    await loadOrCreateProfile(auth.currentUser);
  };

  const updateUserProfile = async (patch: { displayName?: string; phone?: string; photoURL?: string }) => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.displayName !== undefined) payload.displayName = truncate(patch.displayName, 120) || 'Student';
    if (patch.phone !== undefined) payload.phone = truncate(patch.phone, 30);
    if (patch.photoURL !== undefined) payload.photoURL = patch.photoURL.slice(0, 1000);
    try {
      await updateDoc(doc(db, 'users', uid), payload);
      if (patch.displayName) {
        await updateProfile(auth.currentUser, { displayName: truncate(patch.displayName, 120) });
      }
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) setProfile(snap.data() as UserProfile);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        isAdmin,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resetPassword,
        logout,
        refreshProfile,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
