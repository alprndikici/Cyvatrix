
const express = require("express");

const CHECK_KEYS = [
  "uniquePasswords",
  "passwordManager",
  "softwareUpdates",
  "phishingAwareness",
  "regularBackups"
];

function formatChecklist(user) {
  const saved = user.securityChecklist || {};
  const items = {};

  for (const key of CHECK_KEYS) {
    items[key] = saved[key] === true;
  }

  const mfaEnabled = user.mfa?.enabled === true;

  const completed =
    CHECK_KEYS.filter(key => items[key]).length +
    (mfaEnabled ? 1 : 0);

  return {
    mfaEnabled,
    items,
    completed,
    total: 6,
    updatedAt: user.securityChecklistUpdatedAt || null
  };
}

function createSecurityChecklistRouter(users, requireAuth) {
  const router = express.Router();

  // All checklist endpoints require authentication.
  router.use(requireAuth);

  // Read the authenticated user's checklist.
  router.get("/", async (req, res) => {
    res.set("Cache-Control", "no-store");

    try {
      const user = await users.findOne({
        _id: req.user._id
      });

      if (!user) {
        return res.status(401).json({
          message: "User not found."
        });
      }

      return res.status(200).json(
        formatChecklist(user)
      );

    } catch (error) {
      console.error("Checklist read error:", error.message);

      return res.status(500).json({
        message: "Unable to load checklist."
      });
    }
  });

  // Save the authenticated user's checklist.
  router.post("/update", async (req, res) => {
    res.set("Cache-Control", "no-store");

    const items = req.body?.items;

    if (
      !items ||
      typeof items !== "object" ||
      Array.isArray(items) ||
      Object.keys(items).length !== CHECK_KEYS.length ||
      !CHECK_KEYS.every(
        key =>
          Object.hasOwn(items, key) &&
          typeof items[key] === "boolean"
      )
    ) {
      return res.status(400).json({
        message: "Invalid checklist data."
      });
    }

    try {
      const updateFields = {};

      for (const key of CHECK_KEYS) {
        updateFields[`securityChecklist.${key}`] = items[key];
      }

      updateFields.securityChecklistUpdatedAt = new Date();

      const result = await users.updateOne(
        { _id: req.user._id },
        { $set: updateFields }
      );

      if (result.matchedCount !== 1) {
        return res.status(401).json({
          message: "User not found."
        });
      }

      const updatedUser = await users.findOne({
        _id: req.user._id
      });

      return res.status(200).json({
        message: "Security checklist saved successfully.",
        ...formatChecklist(updatedUser)
      });

    } catch (error) {
      console.error("Checklist update error:", error.message);

      return res.status(500).json({
        message: "Unable to save checklist."
      });
    }
  });

  return router;
}

module.exports = createSecurityChecklistRouter;
