
document.addEventListener("DOMContentLoaded", () => {
  const input = document.getElementById("test-password");
  const showPassword = document.getElementById("show-password");
  const meter = document.getElementById("strength-meter");
  const label = document.getElementById("strength-label");
  const tipsList = document.getElementById("password-tips");

  const labels = [
    "Very Weak",
    "Weak",
    "Fair",
    "Good",
    "Strong"
  ];

  function evaluatePassword(password) {
    const tips = [];
    const length = password.length;

    const hasLowercase = /[a-z]/.test(password);
    const hasUppercase = /[A-Z]/.test(password);
    const hasNumbers = /[0-9]/.test(password);
    const hasSymbols = /[^a-zA-Z0-9]/.test(password);

    const variety = [
      hasLowercase,
      hasUppercase,
      hasNumbers,
      hasSymbols
    ].filter(Boolean).length;

    const commonPattern =
      /password|123456|qwerty|letmein|admin|welcome|1234|abcd|asdf/i
        .test(password);

    const repeatedPattern = /(.{1,3})\1{2,}/.test(password);

    let score = 0;

    // Length is the most important basic indicator.
    if (length >= 8) score = 1;
    if (length >= 12) score = 2;
    if (length >= 16) score = 3;
    if (length >= 20) score = 4;

    // Character variety can improve the estimate.
    if (length >= 12 && variety >= 3) {
      score = Math.min(4, score + 1);
    }

    if (length < 12) {
      tips.push("Use at least 12 characters. Longer is better.");
      score = Math.min(score, 1);
    }

    if (length >= 12 && length < 16) {
      tips.push("Consider 16 or more characters.");
    }

    if (variety < 3 && length < 20) {
      tips.push(
        "Consider a longer passphrase or more varied characters."
      );
    }

    if (commonPattern) {
      tips.push(
        "Avoid common passwords and predictable sequences."
      );
      score = Math.min(score, 1);
    }

    if (repeatedPattern) {
      tips.push("Avoid repeating the same pattern.");
      score = Math.min(score, 1);
    }

    if (length < 8) {
      score = 0;
    }

    if (tips.length === 0) {
      tips.push(
        "Good start! Make sure this password is unique."
      );
    }

    tips.push(
      "Use a password manager and enable MFA when available."
    );

    return { score, tips };
  }

  function updateStrength() {
    const password = input.value;

    if (!password) {
      meter.value = 0;
      label.textContent = "Enter a password to begin.";
      tipsList.replaceChildren();
      return;
    }

    const result = evaluatePassword(password);

    meter.value = result.score;
    label.textContent =
      `Estimated strength: ${labels[result.score]}`;

    tipsList.replaceChildren();

    result.tips.forEach(tip => {
      const item = document.createElement("li");
      item.textContent = tip;
      tipsList.appendChild(item);
    });
  }

  input.addEventListener("input", updateStrength);

  showPassword.addEventListener("change", () => {
    input.type = showPassword.checked ? "text" : "password";
  });
});
