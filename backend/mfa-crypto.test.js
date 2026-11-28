
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");

const { createSecret } = require("./totp");

const {
  encryptMfaSecret,
  decryptMfaSecret
} = require("./mfa-crypto");

// Test key: not used for real accounts.
const testKey = randomBytes(32).toString("hex");
const userId = "507f1f77bcf86cd799439011";

const secret = createSecret();

// Encrypt the TOTP secret.
const encrypted = encryptMfaSecret(
  secret,
  userId,
  testKey
);

assert.notEqual(encrypted, secret);
console.log("Encryption test: PASS");

// Decrypt and compare.
const decrypted = decryptMfaSecret(
  encrypted,
  userId,
  testKey
);

assert.equal(decrypted, secret);
console.log("Decryption test: PASS");

// Reject another user's ID.
assert.throws(() => {
  decryptMfaSecret(
    encrypted,
    "507f1f77bcf86cd799439012",
    testKey
  );
});

console.log("User binding test: PASS");

// Reject modified encrypted data.
const tamperedParts = encrypted.split(".");

tamperedParts[2] =
  (tamperedParts[2][0] === "a" ? "b" : "a") +
  tamperedParts[2].slice(1);

assert.throws(() => {
  decryptMfaSecret(
    tamperedParts.join("."),
    userId,
    testKey
  );
});

console.log("Tamper detection test: PASS");
