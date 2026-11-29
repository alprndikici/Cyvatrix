
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("mfa-login-form");
  if (!form) return;

  const codeInput = document.getElementById("mfa-code");
  const message = form.querySelector(".form-message");
  const submitButton = form.querySelector(
    'button[type="submit"]'
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const code = codeInput.value.trim();

    message.textContent = "";
    message.style.color = "";

    if (!/^[0-9]{6}$/.test(code)) {
      message.textContent = "Enter a valid 6-digit code.";
      message.style.color = "#ef4444";
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Verifying...";

    try {
      const response = await fetch("/api/mfa/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "same-origin",
        body: JSON.stringify({ code }),
        signal: AbortSignal.timeout(15000)
      });

      const data = await response.json();

      if (!response.ok) {
        message.textContent =
          data.message || "MFA verification failed.";
        message.style.color = "#ef4444";
        codeInput.value = "";
        return;
      }

      message.textContent =
        "Verification successful! Redirecting...";
      message.style.color = "#22c55e";

      form.reset();

      setTimeout(() => {
        window.location.replace("dashboard.html");
      }, 1000);

    } catch (error) {
      console.error("MFA verification error:", error);

      message.textContent =
        "Unable to verify your code. Please try again.";
      message.style.color = "#ef4444";

    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Verify & Sign In";
    }
  });
});
