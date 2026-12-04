// Pure-logic tests for the OTP Edge Function shared helpers.
// These tests need NO Supabase project, NO secrets and NO network:
//   node --experimental-strip-types supabase/tests/otp-logic.test.mjs
// (Node >= 22.6 required for type stripping.)
const assert = (cond, msg) => { if (!cond) { console.error('FAIL:', msg); process.exitCode = 1; } else console.log('PASS:', msg); };
const m = await import('../functions/_shared/otp.ts');

assert(m.normalizePhone('09121234567') === '09121234567', 'plain phone');
assert(m.normalizePhone('۰۹۱۲۱۲۳۴۵۶۷') === '09121234567', 'persian digits');
assert(m.normalizePhone('+98 912 123 4567') === '09121234567', '+98 with spaces');
assert(m.normalizePhone('00989121234567') === '00989121234567'.replace('0098', '0'), '0098 prefix');
assert(m.normalizePhone('9121234567') === '09121234567', '10-digit no leading zero');
assert(m.normalizePhone('12345') === null, 'invalid rejected');
assert(m.normalizePhone('0912123456') === null, 'too short rejected');

assert(m.normalizeCode('۱۲۳۴۵') === '12345', 'persian code');
assert(m.normalizeCode('12345') === '12345', 'latin code');
assert(m.normalizeCode('1234') === null, '4-digit rejected');
assert(m.normalizeCode('abc12345') === '12345', 'code with junk stripped');

assert(m.toLatinDigits('۱۲۳') === '123', 'toLatinDigits persian');
assert(m.toLatinDigits('٤٥٦') === '456', 'toLatinDigits arabic');

const code = m.generateCode();
assert(/^\d{5}$/.test(code) && code >= '10000' && code <= '99999', 'code is 5 digits in range: ' + code);

const salt = m.randomSalt();
assert(/^[0-9a-f]{32}$/.test(salt), 'salt is 32 hex chars');

const h1 = await m.hashCode('12345', 'salt1');
const h2 = await m.hashCode('12345', 'salt2');
const h3 = await m.hashCode('12345', 'salt1');
assert(/^[0-9a-f]{64}$/.test(h1), 'hash is 64 hex chars (sha256)');
assert(h1 !== h2, 'different salts produce different hashes');
assert(h1 === h3, 'same salt+code produce identical hash');

assert(m.timingSafeEqualHex(h1, h3) === true, 'timingSafeEqualHex matches');
assert(m.timingSafeEqualHex(h1, h2) === false, 'timingSafeEqualHex mismatches');
assert(m.timingSafeEqualHex('ab', 'abc') === false, 'timingSafeEqualHex length mismatch');

console.log(process.exitCode ? '\nSOME TESTS FAILED' : '\nALL TESTS PASSED');
