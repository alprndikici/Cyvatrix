
document.addEventListener("DOMContentLoaded", () => {
  const steps = {
    setup: document.getElementById("setup-step"),
    verify: document.getElementById("verify-step"),
    enable: document.getElementById("enable-step"),
    enabled: document.getElementById("enabled-step")
  };

  const message = document.getElementById("mfa-message");
  const secretOutput = document.getElementById("setup-secret");

  function showStep(stepName) {
    for (const [name, element] of Object.entries(steps)) {
      element.hidden = name !== stepName;
    }
  }

  function showMessage(text, isError = false) {
    message.textContent = text;
    message.style.color = isError ? "#f87171" : "#5eead4";
  }

  async function api(path, method = "GET", payload = null) {
    const response = await fetch(path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: payload
        ? { "Content-Type": "application/json" }
        : {},
      body: payload ? JSON.stringify(payload) : undefined
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || `HTTP ${response.status}`);
    }

    return data;
  }

  // Get current MFA status.
  async function loadStatus() {
    try {
      const data = await api("/api/mfa/status");

      if (data.enabled === true) {
        showStep("enabled");
        showMessage("MFA is already enabled.");
      } else if (data.setupVerified === true) {
        showStep("enable");
        showMessage(
          "Setup verified. Confirm your password to enable MFA."
        );
      } else {
        showStep("setup");
        showMessage("MFA is not enabled yet.");
      }

    } catch (error) {
      showMessage(
        "Unable to check MFA status. Please sign in again.",
        true
      );
      showStep("setup");
    }
  }

  // STEP 1: Generate MFA setup secret.
  document.getElementById("setup-form")
    .addEventListener("submit", async event => {
      event.preventDefault();

      const input = document.getElementById("setup-password");
      const password = input.value;
      const button = event.currentTarget.querySelector("button");

      button.disabled = true;

      try {
        const data = await api("/api/mfa/setup", "POST", {
          password
        });

        secretOutput.textContent = data.secret;

        showStep("verify");
        showMessage(
          "Add this key to your authenticator, then enter the code."
        );

      } catch (error) {
        showMessage(error.message, true);

      } finally {
        input.value = "";
        button.disabled = false;
      }
    });

  // STEP 2: Verify authenticator code.
  document.getElementById("verify-form")
    .addEventListener("submit", async event => {
      event.preventDefault();

      const input = document.getElementById("verify-code");
      const code = input.value.trim();
      const button = event.currentTarget.querySelector("button");

      if (!/^[0-9]{6}$/.test(code)) {
        showMessage("Enter a valid 6-digit code.", true);
        return;
      }

      button.disabled = true;

      try {
        const data = await api(
          "/api/mfa/verify-setup",
          "POST",
          { code }
        );

        if (data.setupVerified !== true) {
          throw new Error("Setup verification was not completed.");
        }

        secretOutput.textContent = "";
        input.value = "";

        showStep("enable");
        showMessage(
          "Authenticator verified! Enable MFA to finish."
        );

      } catch (error) {
        showMessage(error.message, true);

      } finally {
        button.disabled = false;
      }
    });

  // STEP 3: Activate MFA on the account.
  document.getElementById("enable-form")
    .addEventListener("submit", async event => {
      event.preventDefault();

      const input = document.getElementById("enable-password");
      const password = input.value;
      const button = event.currentTarget.querySelector("button");

      button.disabled = true;

      try {
        const data = await api("/api/mfa/enable", "POST", {
          password
        });

        if (data.enabled !== true) {
          throw new Error("MFA activation was not confirmed.");
        }

        showStep("enabled");
        showMessage(
          "MFA enabled successfully! Please sign in again."
        );

        window.setTimeout(() => {
          window.location.replace("login.html");
        }, 1500);

      } catch (error) {
        showMessage(error.message, true);

      } finally {
        input.value = "";
        button.disabled = false;
      }
    });

  document.getElementById("restart-setup")
    .addEventListener("click", () => {
      secretOutput.textContent = "";
      showStep("setup");
      showMessage("Enter your password to restart MFA setup.");
    });

  loadStatus();
});
