
const express = require("express");
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");

const { verifyTotp } = require("./totp");
const { decryptMfaSecret } = require("./mfa-crypto");

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: false,
  path: "/api"
};

function readCookie(header, name) {
  const entry = (header || "")
    .split(";")
    .map(item => item.trim())
    .find(item => item.startsWith(name + "="));

  return entry ? entry.slice(name.length + 1) : null;
}

function createMfaLoginRouter(users) {
  const router = express.Router();

  router.post("/login", async (req, res) => {
    res.set("Cache-Control", "no-store");

    const code = req.body?.code;

    if (typeof code !== "string" ||
        !/^[0-9]{6}$/.test(code)) {
      return res.status(400).json({
        message: "Enter a valid 6-digit code."
      });
    }

    const pendingToken = readCookie(
      req.headers.cookie,
      "cyvatrix_mfa_pending"
    );

    if (!pendingToken) {
      return res.status(401).json({
        message: "MFA login session required."
      });
    }

    let decoded;

    try {
      decoded = jwt.verify(
        pendingToken,
        process.env.JWT_SECRET,
        {
          algorithms: ["HS256"],
          issuer: "cyvatrix",
          audience: "cyvatrix-mfa"
        }
      );
    } catch {
      return res.status(401).json({
        message: "MFA session expired. Sign in again."
      });
    }

    if (
      decoded.purpose !== "mfa" ||
      typeof decoded.jti !== "string" ||
      typeof decoded.sub !== "string" ||
      !/^[a-f0-9]{24}$/i.test(decoded.sub)
    ) {
      return res.status(401).json({
        message: "Invalid MFA session."
      });
    }

    try {
      const userId = new ObjectId(decoded.sub);

      // Atomically count attempts for this challenge.
      const user = await users.findOneAndUpdate(
        {
          _id: userId,
          "mfa.enabled": true,
          "mfa.challengeId": decoded.jti,
          "mfa.challengeExpiresAt": { $gt: new Date() },
          "mfa.challengeAttempts": { $lt: 5 }
        },
        {
          $inc: { "mfa.challengeAttempts": 1 }
        },
        {
          returnDocument: "after"
        }
      );

      if (!user) {
        return res.status(401).json({
          message: "MFA challenge invalid or expired."
        });
      }

      const secret = decryptMfaSecret(
        user.mfa.encrypted,
        userId.toString()
      );

      const verification = verifyTotp(secret, code);

      if (!verification.valid) {
        return res.status(401).json({
          message: "Invalid authenticator code."
        });
      }

      // Reject replayed TOTP codes and consumed challenges.
      const updated = await users.updateOne(
        {
          _id: userId,
          "mfa.enabled": true,
          "mfa.challengeId": decoded.jti,
          "mfa.challengeExpiresAt": { $gt: new Date() },
          $or: [
            { "mfa.lastUsedStep": { $exists: false } },
            {
              "mfa.lastUsedStep": {
                $lt: verification.timeStep
              }
            }
          ]
        },
        {
          $set: {
            "mfa.lastUsedStep": verification.timeStep
          },
          $unset: {
            "mfa.challengeId": "",
            "mfa.challengeExpiresAt": "",
            "mfa.challengeAttempts": ""
          }
        }
      );

      if (updated.modifiedCount !== 1) {
        return res.status(401).json({
          message: "Code already used or challenge expired."
        });
      }

      const sessionToken = jwt.sign(
        {
          sub: userId.toString(),
          amr: ["pwd", "otp"]
        },
        process.env.JWT_SECRET,
        {
          algorithm: "HS256",
          expiresIn: "1h",
          issuer: "cyvatrix",
          audience: "cyvatrix-web"
        }
      );

      res.clearCookie(
        "cyvatrix_mfa_pending",
        cookieOptions
      );

      res.cookie("cyvatrix_session", sessionToken, {
        ...cookieOptions,
        maxAge: 60 * 60 * 1000
      });

      return res.status(200).json({
        message: "Login successful!",
        user: {
          id: userId.toString(),
          name: user.name,
          email: user.email
        }
      });

    } catch (error) {
      console.error("MFA login error:", error.message);

      return res.status(500).json({
        message: "MFA login failed."
      });
    }
  });

  return router;
}

module.exports = createMfaLoginRouter;
