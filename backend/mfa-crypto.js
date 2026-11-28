
const {
  randomBytes,
  createCipheriv,
  createDecipheriv
} = require("node:crypto");

function getKey(hexKey) {
  if (
    typeof hexKey !== "string" ||
    !/^[a-fA-F0-9]{64}$/.test(hexKey)
  ) {
    throw new Error("Invalid MFA encryption key");
  }

  return Buffer.from(hexKey, "hex");
}

function getAAD(userId) {
  if (
    typeof userId !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(userId)
  ) {
    throw new Error("Invalid user ID");
  }

  return Buffer.from(
    `cyvatrix:mfa:v1:${userId.toLowerCase()}`
  );
}

function encryptMfaSecret(
  secret,
  userId,
  keyHex = process.env.MFA_ENCRYPTION_KEY
) {
  if (
    typeof secret !== "string" ||
    !/^[A-Z2-7]{32}$/.test(secret)
  ) {
    throw new Error("Invalid TOTP secret");
  }

  const key = getKey(keyHex);
  const iv = randomBytes(12);

  const cipher = createCipheriv(
    "aes-256-gcm",
    key,
    iv
  );

  cipher.setAAD(getAAD(userId));

  const encrypted = Buffer.concat([
    cipher.update(secret, "utf8"),
    cipher.final()
  ]);

  const tag = cipher.getAuthTag();

  return [
    "v1",
    iv.toString("hex"),
    tag.toString("hex"),
    encrypted.toString("hex")
  ].join(".");
}

function decryptMfaSecret(
  payload,
  userId,
  keyHex = process.env.MFA_ENCRYPTION_KEY
) {
  if (typeof payload !== "string") {
    throw new Error("Invalid encrypted MFA data");
  }

  const parts = payload.split(".");

  if (
    parts.length !== 4 ||
    parts[0] !== "v1" ||
    !/^[a-f0-9]{24}$/.test(parts[1]) ||
    !/^[a-f0-9]{32}$/.test(parts[2]) ||
    !/^[a-f0-9]{64}$/.test(parts[3])
  ) {
    throw new Error("Invalid encrypted MFA data");
  }

  const key = getKey(keyHex);

  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(parts[1], "hex"),
    { authTagLength: 16 }
  );

  decipher.setAAD(getAAD(userId));
  decipher.setAuthTag(Buffer.from(parts[2], "hex"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(parts[3], "hex")),
    decipher.final()
  ]);

  const secret = decrypted.toString("utf8");

  if (!/^[A-Z2-7]{32}$/.test(secret)) {
    throw new Error("Invalid decrypted TOTP secret");
  }

  return secret;
}

module.exports = {
  encryptMfaSecret,
  decryptMfaSecret
};
