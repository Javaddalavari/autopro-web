// Tests for the profile/session state machine (src/lib/profile-session.ts).
// These tests need NO Supabase project, NO secrets and NO network:
//   node --experimental-strip-types supabase/tests/profile-session.test.mjs
// (Node >= 22.6 required for type stripping.)
const assert = (cond, msg) => { if (!cond) { console.error('FAIL:', msg); process.exitCode = 1; } else console.log('PASS:', msg); };
const m = await import('../../src/lib/profile-session.ts');
const {
  profileSessionReducer: r,
  initialProfileSessionState: init,
  innerScreensBlocked,
  authSessionReducer: ar,
  initialAuthSessionState: ainit,
  initialAuthWiring: aw,
  sessionIdentityFromSession,
  applyGetSessionResult,
  applyGetSessionError,
  applyAuthEvent,
  shouldCommitRoleSave,
} = m;

const USER_A = 'aaaaaaaa-1111-2222-3333-444444444444';
const USER_B = 'bbbbbbbb-1111-2222-3333-444444444444';
const NEW_USER_PROFILE = { account_type: 'driver', onboarding_completed: false };
const DONE = (t) => ({ account_type: t, onboarding_completed: true });

// --- 1. Loading gate: no inner screen before the profile of the CURRENT
// session.user.id has been fetched (also prevents premature RoleScreen flash
// before the fetch effect even starts).
let s = r(init, { type: 'session_user_changed', userId: USER_A });
assert(s.currentUserId === USER_A && s.pendingUserId === USER_A && s.profileUserId === null, 'after login, profile is pending for the current user');
assert(s.epoch === 1, 'first login bumps session epoch to 1');
assert(innerScreensBlocked(s, USER_A) === true, 'inner app screens blocked while profile is loading');

// --- 2. New user (default driver, onboarding incomplete): gate opens but
// role selection is required; user never reaches the main app.
s = r(s, { type: 'profile_loaded', userId: USER_A, profile: NEW_USER_PROFILE });
assert(innerScreensBlocked(s, USER_A) === false, 'gate opens once the current user profile is loaded');
assert(s.role === null, 'new user has no restored role');

// --- 3. Completed onboarding restores the saved role (fresh login session).
s = r(init, { type: 'session_user_changed', userId: USER_A });
s = r(s, { type: 'profile_loaded', userId: USER_A, profile: DONE('shop') });
assert(s.role === 'shop' && s.profileUserId === USER_A, 'completed onboarding restores saved role');

// --- 4. role_saved updates role and onboarding flag locally.
s = r(s, { type: 'role_saved', userId: USER_A, epoch: 1, role: 'mobile' });
assert(s.role === 'mobile' && s.profile?.onboarding_completed === true, 'role_saved updates role and onboarding flag');

// --- 5. Account switch clears previous user role/profile and re-blocks.
s = r(s, { type: 'session_user_changed', userId: USER_B });
assert(s.epoch === 2, 'user switch bumps session epoch');
assert(s.role === null && s.profile === null && s.roleWarning === null, 'user switch clears previous role, profile and warning');
assert(s.currentUserId === USER_B && s.pendingUserId === USER_B && s.profileUserId === null, 'user switch starts a pending load for the new user');
assert(innerScreensBlocked(s, USER_B) === true, 'inner screens blocked after switch (no flash of previous user data)');

// --- 6. Late response for the PREVIOUS user must be ignored entirely.
const before = s;
s = r(s, { type: 'profile_loaded', userId: USER_A, profile: DONE('parts') });
assert(s === before, 'late response for previous user does not change state');
assert(s.role === null && s.profileUserId === null, 'previous user data was not applied');

// --- 7. The correct response for the current user still applies.
s = r(s, { type: 'profile_loaded', userId: USER_B, profile: DONE('parts') });
assert(s.role === 'parts' && s.profileUserId === USER_B, 'current user response applies normally');

// --- 8. A second (duplicate) response after consumption is ignored.
const consumed = s;
s = r(s, { type: 'profile_loaded', userId: USER_B, profile: DONE('driver') });
assert(s === consumed, 'duplicate response after pending resolved is ignored');

// --- 9. Logout clears everything.
s = r(s, { type: 'session_user_changed', userId: null });
assert(s.epoch === 3, 'logout bumps session epoch');
assert(s.currentUserId === null && s.role === null && s.profile === null && s.profileUserId === null && s.pendingUserId === null, 'logout clears current user, role, profile and pending state');
assert(innerScreensBlocked(s, null) === false, 'no inner-screen gate while signed out (LoginScreen renders)');

// --- 10. Profile load failure keeps the recovery path visible.
s = r(init, { type: 'session_user_changed', userId: USER_B });
s = r(s, { type: 'profile_load_failed', userId: USER_B, warning: 'خطا' });
assert(s.profileUserId === USER_B && s.roleWarning === 'خطا' && s.role === null, 'load failure marks profile fetched with warning and no role');

// --- 11. Failed response for a stale user is ignored too.
s = r(init, { type: 'session_user_changed', userId: USER_B });
const stale = r(s, { type: 'profile_load_failed', userId: USER_A, warning: 'خطا' });
assert(stale === s, 'load failure for previous user does not change state');

// --- 12. Duplicate session_user_changed with the same id is a no-op
// (no spurious clearing if the effect re-runs).
s = r(init, { type: 'session_user_changed', userId: USER_A });
s = r(s, { type: 'profile_loaded', userId: USER_A, profile: DONE('driver') });
const same = r(s, { type: 'session_user_changed', userId: USER_A });
assert(same === s, 'session_user_changed with same user id is a no-op');

// --- 13. role_saved without a signed-in user is ignored.
const anon = r(init, { type: 'role_saved', userId: USER_A, epoch: 0, role: 'driver' });
assert(anon.role === null, 'role_saved without current user is ignored');

// --- 14. Render gate before the useEffect runs: session switched from A
// (loaded, with role) to B; the reducer still holds A's state, but the gate
// compares against the REAL session user id and stays closed.
s = r(init, { type: 'session_user_changed', userId: USER_A });
s = r(s, { type: 'profile_loaded', userId: USER_A, profile: DONE('shop') });
const aState = s;
assert(aState.currentUserId === USER_A && aState.profileUserId === USER_A && aState.role === 'shop', 'precondition: user A fully loaded with role');
assert(innerScreensBlocked(aState, USER_B) === true, 'gate stays closed for session B before useEffect runs');
assert(aState.role === 'shop' && innerScreensBlocked(aState, USER_B) === true, 'role of user A is never shown on first render of session B');

// --- 15. Late successful RPC response from user A after user B is signed in:
// B's role must not change.
s = r(aState, { type: 'session_user_changed', userId: USER_B });
s = r(s, { type: 'profile_loaded', userId: USER_B, profile: DONE('parts') });
const bState = s;
const staleRpc = r(bState, { type: 'role_saved', userId: USER_A, epoch: 1, role: 'mobile' });
assert(staleRpc === bState && staleRpc.role === 'parts', 'RPC response of user A after login of user B does not change B role');

// --- 16. RPC response after logout must not create/apply any state.
s = r(bState, { type: 'session_user_changed', userId: null });
const loggedOut = s;
const rpcAfterLogout = r(loggedOut, { type: 'role_saved', userId: USER_B, epoch: 2, role: 'mobile' });
assert(rpcAfterLogout === loggedOut && rpcAfterLogout.role === null && rpcAfterLogout.currentUserId === null, 'RPC response after logout applies nothing');

// --- 17. Valid RPC response for the current user is accepted.
s = r(bState, { type: 'role_saved', userId: USER_B, epoch: 2, role: 'driver' });
assert(s.role === 'driver' && s.profile?.account_type === 'driver' && s.profile?.onboarding_completed === true, 'valid RPC response for same user is applied');

// --- 18. role_saved is also rejected while the current user's profile has
// not finished loading (profileUserId not yet the current user).
s = r(init, { type: 'session_user_changed', userId: USER_B });
const pendingRpc = r(s, { type: 'role_saved', userId: USER_B, role: 'driver' });
assert(pendingRpc === s && pendingRpc.role === null, 'role_saved before profile load completes is rejected');

// --- 19. Stale RPC response of user A from a PREVIOUS session, after
// logout and re-login of the SAME user A, is rejected via epoch; a fresh
// same-session response is accepted.
s = r(init, { type: 'session_user_changed', userId: USER_A });
s = r(s, { type: 'profile_loaded', userId: USER_A, profile: DONE('shop') });
const previousEpoch = s.epoch;
s = r(s, { type: 'session_user_changed', userId: null });
assert(s.epoch === previousEpoch + 1, 'logout before re-login bumps epoch');
s = r(s, { type: 'session_user_changed', userId: USER_A });
assert(s.epoch === previousEpoch + 2 && s.currentUserId === USER_A, 're-login of the same user bumps epoch again');
s = r(s, { type: 'profile_loaded', userId: USER_A, profile: DONE('driver') });
const staleSameUser = r(s, { type: 'role_saved', userId: USER_A, epoch: previousEpoch, role: 'mobile' });
assert(staleSameUser === s && staleSameUser.role === 'driver', 'stale RPC response of A from previous session is rejected after logout + re-login');
s = r(s, { type: 'role_saved', userId: USER_A, epoch: s.epoch, role: 'mobile' });
assert(s.role === 'mobile' && s.profile?.onboarding_completed === true, 'valid same-session RPC response is accepted');

// =====================================================================
// Auth event ORDERING tests (Root.js connection wiring, coordinator level)

// --- 20. Normal startup: getSession resolves BEFORE any auth event.
let c = ar(ainit, { type: 'auth_get_session_resolved', userId: USER_A });
assert(c.currentUserId === USER_A && c.epoch === 1 && c.authEventSeen === false, 'getSession-first startup applies session and epoch');
c = ar(c, { type: 'auth_state_changed', userId: USER_A });
assert(c.authEventSeen === true && c.epoch === 1 && c.currentUserId === USER_A, 'auth event after getSession with same user is a no-op (no unjustified epoch bump)');

// --- 21. Repeated auth events for the same user (e.g. TOKEN_REFRESHED)
// never bump the epoch.
const repeated = ar(c, { type: 'auth_state_changed', userId: USER_A });
assert(repeated.epoch === 1 && repeated.currentUserId === USER_A, 'repeated auth events for the same user do not bump epoch');

// --- 22. Late getSession after an auth event must be suppressed entirely
// and must not overwrite the newer session or epoch.
c = ar(ainit, { type: 'auth_state_changed', userId: USER_B });
c = ar(c, { type: 'auth_get_session_resolved', userId: USER_A });
assert(c.currentUserId === USER_B && c.epoch === 1 && c.authEventSeen === true, 'late getSession result is suppressed after an auth event');

// --- 23. Late getSession after SIGNED_OUT must not resurrect a session.
c = ar(ainit, { type: 'auth_state_changed', userId: USER_A });
c = ar(c, { type: 'auth_state_changed', userId: null });
assert(c.currentUserId === null && c.epoch === 2, 'logout via auth event clears session');
c = ar(c, { type: 'auth_get_session_resolved', userId: USER_A });
assert(c.currentUserId === null && c.epoch === 2, 'late getSession after logout does not resurrect the session');

// --- 24. Stale RPC in the window between auth event (A->B) and the useEffect
// run: the coordinator already holds B/epoch2 synchronously, so A's response
// is rejected even before the profile effect runs.
c = ar(ainit, { type: 'auth_state_changed', userId: USER_A });
c = ar(c, { type: 'profile_loaded', userId: USER_A, profile: DONE('shop') });
const coordA = c;
assert(coordA.epoch === 1 && coordA.profileUserId === USER_A, 'precondition: A loaded at epoch 1');
c = ar(coordA, { type: 'auth_state_changed', userId: USER_B });
assert(c.epoch === 2 && c.currentUserId === USER_B && c.profileUserId === null, 'auth event registered synchronously at first reliable point');
const staleInWindow = ar(c, { type: 'role_saved', userId: USER_A, epoch: 1, role: 'mobile' });
assert(staleInWindow === c && staleInWindow.role === null, 'stale RPC of A rejected in the pre-effect window after A->B switch');

// --- 25. Stale RPC of A after logout + re-login of A (coordinator level):
// epoch distinguishes same-user sessions.
c = ar(coordA, { type: 'auth_state_changed', userId: null });
c = ar(c, { type: 'auth_state_changed', userId: USER_A });
assert(c.epoch === 3 && c.currentUserId === USER_A && c.profileUserId === null, 'logout + re-login of same user bumps epoch twice');
const staleAfterRelogin = ar(c, { type: 'role_saved', userId: USER_A, epoch: 1, role: 'mobile' });
assert(staleAfterRelogin === c && staleAfterRelogin.role === null, 'RPC response of A from previous session rejected after re-login');

// --- 26. Valid RPC in the new session is accepted at coordinator level.
c = ar(c, { type: 'profile_loaded', userId: USER_A, profile: DONE('driver') });
c = ar(c, { type: 'role_saved', userId: USER_A, epoch: 3, role: 'parts' });
assert(c.role === 'parts' && c.profile?.onboarding_completed === true, 'valid same-session RPC accepted at coordinator level');

// --- 27. RPC after logout at coordinator level applies nothing.
c = ar(c, { type: 'auth_state_changed', userId: null });
const coordLoggedOut = c;
const rpcOut = ar(coordLoggedOut, { type: 'role_saved', userId: USER_A, epoch: 4, role: 'shop' });
assert(rpcOut === coordLoggedOut && rpcOut.role === null, 'RPC response after logout applies nothing at coordinator level');

// =====================================================================
// Auth WIRING helpers (the exact ref logic used by Root.js auth callbacks)

// --- 28. Session identity extraction mirrors Root's usage.
assert(sessionIdentityFromSession({ user: { id: USER_A } }) === USER_A, 'sessionIdentityFromSession extracts user id');
assert(sessionIdentityFromSession({ user: null }) === null && sessionIdentityFromSession(null) === null && sessionIdentityFromSession(undefined) === null, 'sessionIdentityFromSession is null-safe');

// --- 29. getSession resolving BEFORE any auth event is applied.
let w = aw();
const applied = applyGetSessionResult(w, USER_A);
assert(applied !== null && applied.sessionUserId === USER_A && applied.authEventSeen === false, 'getSession before any auth event is applied');

// --- 30. Late getSession AFTER an auth event is discarded entirely: the
// null return is the exact gate that prevents setSession/setPhone from ever
// running, so neither session nor phone can be overwritten.
w = applyAuthEvent(aw(), USER_B);
assert(applyGetSessionResult(w, USER_A) === null, 'late getSession after an auth event is discarded (cannot overwrite session or phone)');
assert(w.authEventSeen === true && w.sessionUserId === USER_B, 'auth event wins the wiring state');

// --- 31. shouldCommitRoleSave at wiring level: allowed for the active user,
// rejected after logout and after switching to another user.
assert(shouldCommitRoleSave(applied, USER_A) === true, 'wiring allows role save for the active session user');
assert(shouldCommitRoleSave({ authEventSeen: true, sessionUserId: null }, USER_A) === false, 'wiring rejects role save after logout (no session user)');
assert(shouldCommitRoleSave(applyAuthEvent(aw(), USER_B), USER_A) === false, 'wiring rejects role save after switching to another user');

// --- 32. Layered defense for stale RPC after logout + re-login of the SAME
// user: the wiring passes (same userId again) but the reducer epoch rejects.
w = applyAuthEvent(aw(), USER_A);
assert(shouldCommitRoleSave(w, USER_A) === true, 're-login of same user passes the wiring layer');
let s2 = r(init, { type: 'session_user_changed', userId: USER_A });
s2 = r(s2, { type: 'session_user_changed', userId: null });
s2 = r(s2, { type: 'session_user_changed', userId: USER_A });
s2 = r(s2, { type: 'profile_loaded', userId: USER_A, profile: DONE('driver') });
const staleThroughLayers = r(s2, { type: 'role_saved', userId: USER_A, epoch: 1, role: 'mobile' });
assert(staleThroughLayers === s2 && staleThroughLayers.role === 'driver', 'stale RPC of previous session of same user rejected by epoch layer');
const freshThroughLayers = r(s2, { type: 'role_saved', userId: USER_A, epoch: s2.epoch, role: 'mobile' });
assert(freshThroughLayers.role === 'mobile', 'fresh RPC of the re-login session accepted through both layers');

// --- 33. getSession rejects BEFORE any auth event: controlled signed-out
// path — loading ends and the user lands on the login screen.
assert(applyGetSessionError(aw(), false) === 'signed_out', 'getSession reject before any auth event ends in controlled signed-out');

// --- 34. getSession rejects AFTER user B signed in via auth event: the
// stale failure must NOT clear the fresh session (no setSession(null)).
const wiringB = applyAuthEvent(aw(), USER_B);
assert(applyGetSessionError(wiringB, false) === 'discard', 'getSession reject after login of B is discarded (session B survives)');

// --- 35. getSession rejects AFTER a SIGNED_OUT auth event: logout stays
// logout; the error path must not create or clear any session state.
const wiringOut = applyAuthEvent(aw(), null);
assert(applyGetSessionError(wiringOut, false) === 'discard', 'getSession reject after SIGNED_OUT is discarded (logout preserved)');

// --- 36. getSession rejects AFTER unmount: no state update at all — the
// disposed guard short-circuits before the wiring decision is even applied.
assert(applyGetSessionError(aw(), true) === 'discard' && applyGetSessionError(wiringB, true) === 'discard', 'getSession reject after unmount performs no state update regardless of wiring');

console.log(process.exitCode ? '\nSOME TESTS FAILED' : '\nALL TESTS PASSED');
