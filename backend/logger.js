
const fs = require("fs");
const path = require("path");

const logDirectory = path.join(__dirname, "logs");
const logFile = path.join(logDirectory, "cyvatrix.log");

const allowedEvents = new Set([
  "USER_REGISTERED",
  "PASSWORD_HASH_CREATED",
  "LOGIN_SUCCESS",
  "LOGIN_FAILED",
  "LOGOUT"
]);

function writeLog(event, status) {
  if (!allowedEvents.has(event)) {
    throw new Error("Invalid log event");
  }

  if (!["SUCCESS", "FAILED"].includes(status)) {
    throw new Error("Invalid log status");
  }

  const timestamp = new Date().toISOString();
  const logEntry = `${timestamp} | ${event} | ${status}\n`;

  fs.mkdirSync(logDirectory, {
    recursive: true,
    mode: 0o700
  });

  fs.appendFileSync(logFile, logEntry, {
    encoding: "utf8",
    mode: 0o600
  });
}

module.exports = { writeLog };
