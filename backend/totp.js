
const {
  randomBytes,
  createHmac,
  timingSafeEqual
} = require("node:crypto");

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PERIOD = 30;

// Convert secret bytes into Base32 format.
function toBase32(buffer) {
  let value = 0;
  let bits = 0;
  let output = "";

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      bits -= 5;
      output += ALPHABET[(value >>> bits) & 31];
    }

    value &= (1 << bits) - 1;
  }

  if (bits > 0) {
    output += ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

// Decode a 20-byte TOTP secret.
function fromBase32(secret) {
  if (
    typeof secret !== "string" ||
    !/^[A-Z2-7]{32}$/.test(secret)
  ) {
    throw new Error("Invalid TOTP secret");
  }

  let value = 0;
  let bits = 0;
  const bytes = [];

  for (const character of secret) {
    value = (value << 5) | ALPHABET.indexOf(character);
    bits += 5;

    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >>> bits) & 255);
      value &= (1 << bits) - 1;
    }
  }

  return Buffer.from(bytes);
}

// Create a cryptographically random secret.
function createSecret() {
  return toBase32(randomBytes(20));
}

// Calculate the time-based authentication code.
function generateTotp(secret, time = Date.now(), digits = 6) {
  if (![6, 8].includes(digits)) {
    throw new Error("Invalid OTP length");
  }

  const key = fromBase32(secret);
  const counter = Math.floor(time / (PERIOD * 1000));

  if (!Number.isSafeInteger(counter) || counter < 0) {
    throw new Error("Invalid timestamp");
  }

  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));

  const digest = createHmac("sha1", key)
    .update(message)
    .digest();

  const offset = digest[digest.length - 1] & 15;

  const binary =
    ((digest[offset] & 127) << 24) |
    ((digest[offset + 1] & 255) << 16) |
    ((digest[offset + 2] & 255) << 8) |
    (digest[offset + 3] & 255);

  return String(binary % (10 ** digits))
    .padStart(digits, "0");
}

// Verify current, previous, or next 30-second window.
function verifyTotp(secret, code, time = Date.now()) {
  if (typeof code !== "string" || !/^[0-9]{6}$/.test(code)) {
    return { valid: false, timeStep: null };
  }

  const currentStep = Math.floor(time / (PERIOD * 1000));

  for (const offset of [-1, 0, 1]) {
    const step = currentStep + offset;
    if (step < 0) continue;

    const expected = generateTotp(
      secret,
      step * PERIOD * 1000
    );

    if (
      timingSafeEqual(
        Buffer.from(expected),
        Buffer.from(code)
      )
    ) {
      return { valid: true, timeStep: step };
    }
  }

  return { valid: false, timeStep: null };
}

module.exports = {
  toBase32,
  createSecret,
  generateTotp,
  verifyTotp
};
