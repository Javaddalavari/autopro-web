import type { ProfileRow } from './profile-state';

// Pure state machine for profile loading across auth session changes.
// Root.js wires this with useReducer so the exact logic below is what runs
// in the app and what the tests exercise.
//
// Guarantees:
// - No inner app screen renders until a profile for the CURRENT
//   session.user.id has been fetched (profileUserId === currentUserId).
// - Role/profile/warning from a previous user are cleared on logout or
//   user-id change.
// - A late profile response for a previous user can never overwrite the
//   state of the current user (request identity guard via pendingUserId).
export type ProfileSessionState = {
  currentUserId: string | null;
  pendingUserId: string | null;
  profileUserId: string | null;
  profile: ProfileRow;
  role: string | null;
  roleWarning: string | null;
  // Monotonically increasing counter bumped on every REAL session change
  // (login, logout, user switch, re-login of the same user). userId alone
  // cannot distinguish a stale RPC response from a previous session of the
  // SAME user after logout/re-login; the epoch can.
  epoch: number;
};

export const initialProfileSessionState: ProfileSessionState = {
  currentUserId: null,
  pendingUserId: null,
  profileUserId: null,
  profile: null,
  role: null,
  roleWarning: null,
  epoch: 0,
};

export type ProfileSessionAction =
  | { type: 'session_user_changed'; userId: string | null }
  | { type: 'profile_loaded'; userId: string; profile: ProfileRow; warning?: string | null }
  | { type: 'profile_load_failed'; userId: string; warning: string }
  | { type: 'role_saved'; userId: string; epoch: number; role: string };

export function profileSessionReducer(
  state: ProfileSessionState,
  action: ProfileSessionAction,
): ProfileSessionState {
  switch (action.type) {
    case 'session_user_changed': {
      if ((state.currentUserId ?? null) === (action.userId ?? null)) return state;
      return {
        currentUserId: action.userId ?? null,
        pendingUserId: action.userId ?? null,
        profileUserId: null,
        profile: null,
        role: null,
        roleWarning: null,
        epoch: state.epoch + 1,
      };
    }
    case 'profile_loaded': {
      // Request identity guard: only accept the response that belongs to
      // the current user AND to the in-flight request.
      if (
        state.currentUserId !== action.userId ||
        state.pendingUserId !== action.userId
      ) {
        return state;
      }
      return {
        ...state,
        pendingUserId: null,
        profileUserId: action.userId,
        profile: action.profile,
        roleWarning: action.warning ?? null,
        role:
          action.profile?.onboarding_completed === true && action.profile?.account_type
            ? action.profile.account_type
            : null,
      };
    }
    case 'profile_load_failed': {
      if (
        state.currentUserId !== action.userId ||
        state.pendingUserId !== action.userId
      ) {
        return state;
      }
      return {
        ...state,
        pendingUserId: null,
        profileUserId: action.userId,
        profile: null,
        roleWarning: action.warning,
      };
    }
    case 'role_saved': {
      // RPC response identity guard: the role may only be recorded when
      // (1) the RPC was initiated by the CURRENT user, (2) the response
      // belongs to the ACTIVE session epoch (logout + re-login of the same
      // user bumps the epoch and rejects the old session's response),
      // (3) the loaded profile belongs to that same user, and (4) that
      // user's profile fetch has actually completed.
      if (
        state.currentUserId === null ||
        action.userId !== state.currentUserId ||
        action.epoch !== state.epoch ||
        state.profileUserId !== state.currentUserId
      ) {
        return state;
      }
      return {
        ...state,
        role: action.role,
        profile: { ...(state.profile ?? {}), account_type: action.role, onboarding_completed: true },
        roleWarning: null,
      };
    }
    default:
      return state;
  }
}

// -------------------------------------------------------------------
// Auth wiring decisions (pure): Root.js stores this tiny value object in a
// ref updated synchronously inside the auth callbacks. Keeping the decisions
// here makes the exact ref logic unit-testable without a React renderer.
export type AuthWiring = {
  authEventSeen: boolean;
  sessionUserId: string | null;
};

export function initialAuthWiring(): AuthWiring {
  return { authEventSeen: false, sessionUserId: null };
}

export function sessionIdentityFromSession(
  s: { user?: { id?: string | null } | null } | null | undefined,
): string | null {
  return s?.user?.id ?? null;
}

// Returns the updated wiring when the getSession result may be applied, or
// null when it must be discarded entirely (a late result that read storage
// before a newer auth event — it can never overwrite session or phone).
export function applyGetSessionResult(
  wiring: AuthWiring,
  userId: string | null,
): AuthWiring | null {
  if (wiring.authEventSeen) return null;
  return { ...wiring, sessionUserId: userId };
}

// Auth events always win: they mark the stream as seen and take over the
// session identity. Repeated same-user events keep the same values (the
// reducer turns them into no-ops without an epoch bump).
export function applyAuthEvent(
  wiring: AuthWiring,
  userId: string | null,
): AuthWiring {
  return { authEventSeen: true, sessionUserId: userId };
}

// Decision for a rejected getSession promise, mirroring the resolve path:
// - 'discard': a newer auth event already defined the session (login/logout
//   must survive) or the component unmounted (no state update allowed).
// - 'signed_out': no auth event was seen, so the controlled failure path
//   ends loading and lands the user on the login screen.
export function applyGetSessionError(
  wiring: AuthWiring,
  disposed: boolean,
): 'signed_out' | 'discard' {
  if (disposed || wiring.authEventSeen) return 'discard';
  return 'signed_out';
}

// First-layer guard for role saving (wiring level); the reducer applies the
// second layer (userId + epoch) on dispatch.
export function shouldCommitRoleSave(
  wiring: AuthWiring,
  initiatorId: string,
): boolean {
  return wiring.sessionUserId === initiatorId;
}

// -------------------------------------------------------------------
// Auth session coordinator: wires the auth event stream (getSession result
// + onAuthStateChange) into the profile state machine at the FIRST reliable
// point. Root.js dispatches these actions synchronously inside the auth
// callbacks so the epoch/currentUserId update never waits for a useEffect,
// closing the window in which a stale role_saved could still be accepted.
export type AuthSessionState = ProfileSessionState & {
  // True once any onAuthStateChange event has been observed. A getSession
  // promise that resolves afterwards is potentially stale (it may have read
  // storage before a newer event) and must never overwrite the session.
  authEventSeen: boolean;
};

export const initialAuthSessionState: AuthSessionState = {
  ...initialProfileSessionState,
  authEventSeen: false,
};

export type AuthSessionAction =
  | { type: 'auth_get_session_resolved'; userId: string | null }
  | { type: 'auth_state_changed'; userId: string | null }
  | ProfileSessionAction;

function delegate(
  state: AuthSessionState,
  action: ProfileSessionAction,
): AuthSessionState {
  const next = profileSessionReducer(state, action);
  return next === state ? state : { ...next, authEventSeen: state.authEventSeen };
}

export function authSessionReducer(
  state: AuthSessionState,
  action: AuthSessionAction,
): AuthSessionState {
  switch (action.type) {
    case 'auth_get_session_resolved': {
      // Late/stale getSession: an auth event already reflected newer state.
      if (state.authEventSeen) return state;
      return delegate(state, { type: 'session_user_changed', userId: action.userId });
    }
    case 'auth_state_changed': {
      const next = delegate(state, { type: 'session_user_changed', userId: action.userId });
      return next === state && state.authEventSeen ? state : { ...next, authEventSeen: true };
    }
    default:
      return delegate(state, action as ProfileSessionAction);
  }
}

// Inner (post-login) screens are blocked until the CURRENT auth session's
// user id matches BOTH the user the reducer is tracking AND the user whose
// profile has been fetched. The session id is passed in directly from render
// so the gate does not depend on a useEffect having run yet: between a
// session change and the effect, a render with the previous user's reducer
// state still cannot leak inner screens or the previous role.
export function innerScreensBlocked(
  state: ProfileSessionState,
  sessionUserId: string | null,
): boolean {
  if (!sessionUserId) return false;
  return state.currentUserId !== sessionUserId || state.profileUserId !== sessionUserId;
}
