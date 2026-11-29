
const express = require("express");
const bcrypt = require("bcrypt");

const {
  createSecret,
  verifyTotp
} = require("./totp");

const {
  encryptMfaSecret,
  decryptMfaSecret
} = require("./mfa-crypto");

function createMfaSetupRouter(users, requireAuth) {
  const router = express.Router();

  router.use(requireAuth);

  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  // Check MFA setup status.
  router.get("/status", (req, res) => {
    res.json({
      enabled: req.user.mfa?.enabled === true,
      setupVerified: req.user.mfa?.setupVerified === true
    });
  });

  // Begin MFA enrollment.
  router.post("/setup", async (req, res) => {
    try {
      if (req.user.mfa?.enabled === true) {
        return res.status(409).json({
          message: "MFA is already enabled."
        });
      }

      const password = req.body?.password;

      if (
        typeof password !== "string" ||
        !password ||
        password.length > 1024
      ) {
        return res.status(400).json({
          message: "Current password is required."
        });
      }

      const correctPassword = await bcrypt.compare(
        password,
        req.user.passwordHash
      );

      if (!correctPassword) {
        return res.status(401).json({
          message: "Incorrect password."
        });
      }

      const secret = createSecret();

      const encrypted = encryptMfaSecret(
        secret,
        req.user._id.toString()
      );

      const expiresAt = new Date(
        Date.now() + 10 * 60 * 1000
      );

      const result = await users.updateOne(
        {
          _id: req.user._id,
          "mfa.enabled": { $ne: true }
        },
        {
          $set: {
            "mfa.pendingEncrypted": encrypted,
            "mfa.pendingExpiresAt": expiresAt,
            "mfa.pendingAttempts": 0,
            "mfa.setupVerified": false
          }
        }
      );

      if (result.matchedCount === 0) {
        return res.status(409).json({
          message: "MFA setup unavailable."
        });
      }

      const label = encodeURIComponent(
        `Cyvatrix:${req.user.email}`
      );

      const otpAuthUrl =
        `otpauth://totp/${label}` +
        `?secret=${secret}` +
        `&issuer=Cyvatrix` +
        `&algorithm=SHA1&digits=6&period=30`;

      res.json({
        message: "Add Cyvatrix to your authenticator.",
        secret,
        otpAuthUrl,
        expiresInSeconds: 600
      });

    } catch (error) {
      console.error("MFA setup error:", error.message);
      res.status(500).json({
        message: "MFA setup failed."
      });
    }
  });

  // Verify an authenticator code during enrollment.
  router.post("/verify-setup", async (req, res) => {
    try {
      const code = req.body?.code;

      if (
        typeof code !== "string" ||
        !/^[0-9]{6}$/.test(code)
      ) {
        return res.status(400).json({
          message: "Enter a valid 6-digit code."
        });
      }

      const mfa = req.user.mfa || {};

      if (mfa.setupVerified === true) {
        return res.status(409).json({
          message: "Setup already verified."
        });
      }

      if (
        !mfa.pendingEncrypted ||
        !(mfa.pendingExpiresAt instanceof Date) ||
        mfa.pendingExpiresAt <= new Date()
      ) {
        return res.status(400).json({
          message: "MFA setup expired. Start again."
        });
      }

      const attempt = await users.updateOne(
        {
          _id: req.user._id,
          "mfa.pendingEncrypted": mfa.pendingEncrypted,
          "mfa.pendingAttempts": { $lt: 5 },
          "mfa.setupVerified": false
        },
        {
          $inc: { "mfa.pendingAttempts": 1 }
        }
      );

      if (attempt.matchedCount === 0) {
        return res.status(429).json({
          message: "Too many attempts. Restart setup."
        });
      }

      const secret = decryptMfaSecret(
        mfa.pendingEncrypted,
        req.user._id.toString()
      );

      const verification = verifyTotp(secret, code);

      if (!verification.valid) {
        return res.status(401).json({
          message: "Invalid authenticator code."
        });
      }

      const updated = await users.updateOne(
        {
          _id: req.user._id,
          "mfa.pendingEncrypted": mfa.pendingEncrypted,
          "mfa.pendingExpiresAt": { $gt: new Date() },
          "mfa.setupVerified": false
        },
        {
          $set: {
            "mfa.setupVerified": true,
            "mfa.pendingLastStep": verification.timeStep
          }
        }
      );

      if (updated.matchedCount === 0) {
        return res.status(409).json({
          message: "MFA setup changed or expired."
        });
      }

      res.json({
        message: "Authenticator verified successfully!",
        setupVerified: true,
        enabled: false
      });

    } catch (error) {
      console.error("MFA verification error:", error.message);
      res.status(500).json({
        message: "MFA verification failed."
      });
    }
  });


  // Enable MFA after successful setup verification.
  router.post("/enable", async (req, res) => {
    try {
      if (req.user.mfa?.enabled === true) {
        return res.status(409).json({
          message: "MFA is already enabled."
        });
      }

      const password = req.body?.password;

      if (
        typeof password !== "string" ||
        password.length === 0 ||
        password.length > 1024
      ) {
        return res.status(400).json({
          message: "Current password is required."
        });
      }

      const mfa = req.user.mfa || {};
      const now = new Date();

      // Require a recently verified setup.
      if (
        mfa.setupVerified !== true ||
        !mfa.pendingEncrypted ||
        !(mfa.pendingExpiresAt instanceof Date) ||
        mfa.pendingExpiresAt <= now ||
        !Number.isSafeInteger(mfa.pendingLastStep)
      ) {
        return res.status(400).json({
          message:
            "MFA setup is not verified or has expired."
        });
      }

      // Reconfirm the account password.
      const passwordMatches = await bcrypt.compare(
        password,
        req.user.passwordHash
      );

      if (!passwordMatches) {
        return res.status(401).json({
          message: "Incorrect password."
        });
      }

      // Activate MFA atomically in MongoDB.
      const result = await users.updateOne(
        {
          _id: req.user._id,
          "mfa.enabled": { $ne: true },
          "mfa.setupVerified": true,
          "mfa.pendingEncrypted": mfa.pendingEncrypted,
          "mfa.pendingExpiresAt": { $gt: new Date() },
          "mfa.pendingLastStep": mfa.pendingLastStep
        },
        {
          $set: {
            "mfa.enabled": true,
            "mfa.encrypted": mfa.pendingEncrypted,
            "mfa.lastUsedStep": mfa.pendingLastStep,
            "mfa.enabledAt": new Date()
          },
          $unset: {
            "mfa.pendingEncrypted": "",
            "mfa.pendingExpiresAt": "",
            "mfa.pendingAttempts": "",
            "mfa.pendingLastStep": "",
            "mfa.setupVerified": ""
          }
        }
      );

      if (result.modifiedCount !== 1) {
        return res.status(409).json({
          message:
            "MFA setup changed or expired. Try again."
        });
      }

      // Clear the old session after enabling MFA.
      res.clearCookie("cyvatrix_session", {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        path: "/api"
      });

      return res.status(200).json({
        message:
          "MFA enabled successfully. Please sign in again.",
        enabled: true
      });

    } catch (error) {
      console.error("MFA enable error:", error.message);

      return res.status(500).json({
        message: "Unable to enable MFA."
      });
    }
  });


  return router;
}

module.exports = createMfaSetupRouter;
