import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, firebaseSignOut, signInWithGooglePopup } from '../lib/firebase.ts';
import type { UserProfile } from '../types/index.ts';

interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  department: string;
  semester: number;
  college: string;
}

interface AuthContextValue {
  profile: UserProfile | null;
  loading: boolean;
  isFirebaseUser: boolean;
  loginWithGoogle: () => Promise<UserProfile>;
  loginWithEmail: (email: string, password: string) => Promise<UserProfile>;
  registerWithEmail: (payload: RegisterPayload) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setProfileDirect: (profile: UserProfile) => void;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  getAuthToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  // In-memory only Bearer token for email/password accounts (never stored in localStorage)
  const localTokenRef = useRef<string | null>(null);

  const getAuthToken = useCallback(async (): Promise<string | null> => {
    await auth.authStateReady();
    if (auth.currentUser) {
      return auth.currentUser.getIdToken();
    }
    return localTokenRef.current;
  }, []);

  const authFetch = useCallback(
    async (input: string, init: RequestInit = {}): Promise<Response> => {
      const token = await getAuthToken();
      const headers = new Headers(init.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (typeof init.body === 'string' && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(input, { ...init, headers });
    },
    [getAuthToken],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        try {
          localTokenRef.current = null;
          const token = await fbUser.getIdToken();
          const res = await fetch('/api/auth/session', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });
          if (res.ok) {
            const data = (await res.json()) as { profile: UserProfile };
            setProfile(data.profile);
          } else {
            setProfile(null);
          }
        } catch {
          setProfile(null);
        } finally {
          setLoading(false);
        }
      } else {
        if (!localTokenRef.current) {
          setProfile(null);
        }
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const loginWithGoogle = useCallback(async (): Promise<UserProfile> => {
    const cred = await signInWithGooglePopup();
    localTokenRef.current = null;
    const token = await cred.user.getIdToken();
    const res = await fetch('/api/auth/session', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Unable to verify Google session.');
    }
    setProfile(data.profile);
    return data.profile as UserProfile;
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<UserProfile> => {
      if (auth.currentUser) {
        await firebaseSignOut();
      }
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Invalid credentials.');
      }
      localTokenRef.current = data.token;
      setProfile(data.profile);
      return data.profile as UserProfile;
    },
    [],
  );

  const registerWithEmail = useCallback(
    async (payload: RegisterPayload): Promise<UserProfile> => {
      if (auth.currentUser) {
        await firebaseSignOut();
      }
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to register account.');
      }
      localTokenRef.current = data.token;
      setProfile(data.profile);
      return data.profile as UserProfile;
    },
    [],
  );

  const logout = useCallback(async () => {
    localTokenRef.current = null;
    if (auth.currentUser) {
      await firebaseSignOut();
    }
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const res = await authFetch('/api/auth/me');
    if (res.ok) {
      const data = await res.json();
      setProfile(data.profile);
    }
  }, [authFetch]);

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        isFirebaseUser: Boolean(firebaseUser),
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        logout,
        refreshProfile,
        setProfileDirect: setProfile,
        authFetch,
        getAuthToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
