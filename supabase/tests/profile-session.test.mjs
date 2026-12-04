// Tests for the profile/session state machine (src/lib/profile-session.ts).
// These tests need NO Supabase project, NO secrets and NO network:
//   node --experimental-strip-types supabase/tests/profile-session.test.mjs
// (Node >= 22.6 required for type stripping.)
const assert = (cond, msg) => { if (!cond) { console.error('FAIL:', msg); process.exitCode = 1; } else console.log('PASS:', msg); };
const m = await import('../../src/lib/profile-session.ts');
const { profileSessionReducer: r, initialProfileSessionState: init, innerScreensBlocked } = m;

const USER_A = 'aaaaaaaa-1111-2222-3333-444444444444';
const USER_B = 'bbbbbbbb-1111-2222-3333-444444444444';
const NEW_USER_PROFILE = { account_type: 'driver', onboarding_completed: false };
const DONE = (t) => ({ account_type: t, onboarding_completed: true });

// --- 1. Loading gate: no inner screen before the profile of the CURRENT
// session.user.id has been fetched (also prevents premature RoleScreen flash
// before the fetch effect even starts).
let s = r(init, { type: 'session_user_changed', userId: USER_A });
assert(s.currentUserId === USER_A && s.pendingUserId === USER_A && s.profileUserId === null, 'after login, profile is pending for the current user');
assert(innerScreensBlocked(s) === true, 'inner app screens blocked while profile is loading');

// --- 2. New user (default driver, onboarding incomplete): gate opens but
// role selection is required; user never reaches the main app.
s = r(s, { type: 'profile_loaded', userId: USER_A, profile: NEW_USER_PROFILE });
assert(innerScreensBlocked(s) === false, 'gate opens once the current user profile is loaded');
assert(s.role === null, 'new user has no restored role');

// --- 3. Completed onboarding restores the saved role (fresh login session).
s = r(init, { type: 'session_user_changed', userId: USER_A });
s = r(s, { type: 'profile_loaded', userId: USER_A, profile: DONE('shop') });
assert(s.role === 'shop' && s.profileUserId === USER_A, 'completed onboarding restores saved role');

// --- 4. role_saved updates role and onboarding flag locally.
s = r(s, { type: 'role_saved', role: 'mobile' });
assert(s.role === 'mobile' && s.profile?.onboarding_completed === true, 'role_saved updates role and onboarding flag');

// --- 5. Account switch clears previous user role/profile and re-blocks.
s = r(s, { type: 'session_user_changed', userId: USER_B });
assert(s.role === null && s.profile === null && s.roleWarning === null, 'user switch clears previous role, profile and warning');
assert(s.currentUserId === USER_B && s.pendingUserId === USER_B && s.profileUserId === null, 'user switch starts a pending load for the new user');
assert(innerScreensBlocked(s) === true, 'inner screens blocked after switch (no flash of previous user data)');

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
assert(s.currentUserId === null && s.role === null && s.profile === null && s.profileUserId === null && s.pendingUserId === null, 'logout clears current user, role, profile and pending state');
assert(innerScreensBlocked(s) === false, 'no inner-screen gate while signed out (LoginScreen renders)');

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
const anon = r(init, { type: 'role_saved', role: 'driver' });
assert(anon.role === null, 'role_saved without current user is ignored');

console.log(process.exitCode ? '\nSOME TESTS FAILED' : '\nALL TESTS PASSED');
