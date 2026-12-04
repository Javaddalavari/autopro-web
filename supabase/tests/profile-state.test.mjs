// Pure-logic tests for the client onboarding/role gate (src/lib/profile-state.ts).
// These tests need NO Supabase project, NO secrets and NO network:
//   node --experimental-strip-types supabase/tests/profile-state.test.mjs
// (Node >= 22.6 required for type stripping.)
const assert = (cond, msg) => { if (!cond) { console.error('FAIL:', msg); process.exitCode = 1; } else console.log('PASS:', msg); };
const m = await import('../../src/lib/profile-state.ts');
const { shouldShowRoleScreen, resolveRole } = m;

const NEW_USER = { account_type: 'driver', onboarding_completed: false };
const DONE = (t) => ({ account_type: t, onboarding_completed: true });

// New user path: account_type defaults to 'driver' in the database, but
// onboarding is not complete, so role selection must still be shown and the
// user must NOT reach the main app.
assert(shouldShowRoleScreen(false, NEW_USER) === true, 'new user (default driver, onboarding incomplete) sees role screen');
assert(resolveRole(NEW_USER) === null, 'new user has no restored role (blocked from main app)');

// All four real enum values restore correctly once onboarding is complete.
assert(shouldShowRoleScreen(false, DONE('driver')) === false, 'completed driver does not see role screen');
assert(shouldShowRoleScreen(false, DONE('shop')) === false, 'completed shop does not see role screen');
assert(shouldShowRoleScreen(false, DONE('mobile')) === false, 'completed mobile does not see role screen');
assert(shouldShowRoleScreen(false, DONE('parts')) === false, 'completed parts does not see role screen');
assert(resolveRole(DONE('driver')) === 'driver', 'driver role restored');
assert(resolveRole(DONE('shop')) === 'shop', 'shop role restored');
assert(resolveRole(DONE('mobile')) === 'mobile', 'mobile role restored');
assert(resolveRole(DONE('parts')) === 'parts', 'parts role restored');

// Profile still loading: no premature screen (neither role screen nor main).
assert(shouldShowRoleScreen(true, null) === false, 'loading profile shows neither role screen nor main');
assert(resolveRole(null) === null, 'loading profile yields no role');

// Profile unreadable/missing (e.g. profileSync failed or fetch error):
// role screen shows again so the user can recover; never the main app.
assert(shouldShowRoleScreen(false, null) === true, 'missing profile shows role screen (recovery path)');
assert(resolveRole(null) === null, 'missing profile yields no role');

// Onboarding flag missing/null must behave like incomplete.
assert(shouldShowRoleScreen(false, { account_type: 'driver', onboarding_completed: null }) === true, 'null onboarding_completed treated as incomplete');
assert(resolveRole({ account_type: 'driver', onboarding_completed: null }) === null, 'null onboarding_completed yields no role');

console.log(process.exitCode ? '\nSOME TESTS FAILED' : '\nALL TESTS PASSED');
