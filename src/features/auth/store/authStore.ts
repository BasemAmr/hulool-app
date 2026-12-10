import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@/api/types';

export type UserRole = 'admin' | 'employee' | 'both' | null;

// Helper function to compute user role based on tm_employees.type
// Falls back to WordPress manage_options capability for users without an explicit type
const computeUserRole = (user: User | null): UserRole => {
  if (!user) return null;

  if (user.type === 'admin') return 'admin';
  if (user.type === 'employee_admin') return 'both';

  // 'employee' is the DB default for anyone with a tm_employees record.
  // It should NOT override actual admin capabilities — always check fallback first.
  // Fallback for users with manage_options but no explicit admin-type in tm_employees:
  if (user.capabilities?.manage_options) return 'admin';

  if (user.type === 'employee') return 'employee';
  return null;
};

// The old onboarding page re-logged in with the already-decoded token, so it stored
// base64("u:u:pass") instead of base64("u:pass"). Every request after that was a 401.
// Pure string check, no request: usernames cannot contain ':', so a real token never matches.
const repairToken = (token: string | null, user: User | null): string | null => {
  if (!token || !user?.username) return token;
  let decoded: string;
  try {
    decoded = atob(token);
  } catch (decodeError) {
    // Not base64 at all, so it is not the corruption this repairs. Keep it: the 401 handler
    // decides whether the session is dead.
    console.warn('Stored auth token is not valid base64, leaving it as is:', decodeError);
    return token;
  }
  const doubled = `${user.username}:${user.username}:`;
  if (!decoded.startsWith(doubled)) return token;
  return btoa(decoded.slice(user.username.length + 1));
};

interface AuthState {
  status: 'idle' | 'authenticated' | 'unauthenticated';
  user: User | null;
  token: string | null; // Base64 encoded 'username:password'
  nonce: string | null;
  lastNonceRefresh: number | null; // Timestamp of last nonce refresh
  userRole: UserRole; // Computed role based on user capabilities
}

interface AuthActions {
  login: (username: string, appPassword: string, user: User) => void;
  logout: () => void;
  // Replaces the profile only; the token is untouched, so the session keeps working.
  setUser: (user: User) => void;
  setNonce: (nonce: string) => void;
  // Helper methods for role checking
  isEmployee: () => boolean;
  isAdmin: () => boolean;
  getUserRole: () => UserRole;
}

const initialState: AuthState = {
  status: 'idle',
  user: null,
  token: null,
  nonce: null,
  lastNonceRefresh: null,
  userRole: null,
};

export const useAuthStore = create<AuthState & AuthActions>()(
  persist(
    (set, get) => ({
      ...initialState,
      login: (username, appPassword, user) => {
        const userRole = computeUserRole(user);
        // The token stored is now base64(username:app_password)
        const token = btoa(`${username}:${appPassword}`);
        set({ 
          status: 'authenticated', 
          user, 
          token, 
          nonce: null, // Nonce is not needed for Application Password auth
          lastNonceRefresh: null,
          userRole 
        });
      },
      logout: () => {
        set({ ...initialState, status: 'unauthenticated' });
      },
      setUser: (user) => {
        // A profile that arrives after logout must not resurrect the user in a logged-out store.
        if (!get().token) return;
        set({ user, userRole: computeUserRole(user) });
      },
      setNonce: (nonce) => {
        set({ nonce, lastNonceRefresh: Date.now() });
      },
      // Helper methods for role checking
      isEmployee: () => {
        const { user } = get();
        return user?.type === 'employee' || user?.type === 'employee_admin';
      },
      isAdmin: () => {
        const { user } = get();
        return user?.type === 'admin' || user?.type === 'employee_admin' || !!user?.capabilities?.manage_options;
      },
      getUserRole: () => {
        const { user } = get();
        if (!user) return null;
        return computeUserRole(user);
      },
    }),
    {
      name: 'hulool-auth-storage', // Key in localStorage
      partialize: (state) => ({ 
        token: state.token, 
        user: state.user, 
        nonce: state.nonce, 
        lastNonceRefresh: state.lastNonceRefresh 
      }), // Persist token, user, nonce, and lastNonceRefresh
      onRehydrateStorage: () => (state) => {
        // After rehydration, set the correct status and userRole based on stored data
        if (state) {
          state.token = repairToken(state.token, state.user);
          if (state.token && state.user) {
            state.status = 'authenticated';
            state.userRole = computeUserRole(state.user);
          } else {
            state.status = 'unauthenticated';
            state.userRole = null;
          }
        }
      },
    }
  )
);