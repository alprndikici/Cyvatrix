
const assert = require("node:assert/strict");

const {
  toBase32,
  createSecret,
  generateTotp,
  verifyTotp
} = require("./totp");

// RFC 6238 official SHA-1 test vector.
const testSecret = toBase32(
  Buffer.from("12345678901234567890", "ascii")
);

const rfcCode = generateTotp(testSecret, 59000, 8);

assert.equal(rfcCode, "94287082");
console.log("RFC 6238 test: PASS");

// Generate a new random secret.
const secret = createSecret();

assert.match(secret, /^[A-Z2-7]{32}$/);
console.log("Secret generation test: PASS");

// Generate and verify a current 6-digit code.
const code = generateTotp(secret);

assert.match(code, /^[0-9]{6}$/);
assert.equal(verifyTotp(secret, code).valid, true);

console.log("TOTP verification test: PASS");

// Reject an invalid code.
assert.equal(
  verifyTotp(secret, "ABCDEF").valid,
  false
);

console.log("Invalid code rejection test: PASS");
