
document.addEventListener("DOMContentLoaded", () => {
  const keys = [
    "uniquePasswords",
    "passwordManager",
    "softwareUpdates",
    "phishingAwareness",
    "regularBackups"
  ];

  const fields = {};

  for (const key of keys) {
    fields[key] = document.querySelector(
      `[data-check="${key}"]`
    );
  }

  const mfaCheckbox =
    document.getElementById("mfa-enabled");

  const progress =
    document.getElementById("checklist-progress");

  const progressLabel =
    document.getElementById("progress-label");

  const saveButton =
    document.getElementById("save-checklist");

  const status =
    document.getElementById("checklist-status");

  let savedItems = null;
  let saving = false;

  function currentItems() {
    const items = {};

    for (const key of keys) {
      items[key] = fields[key].checked;
    }

    return items;
  }

  function updateProgress() {
    const items = currentItems();

    const completed =
      keys.filter(key => items[key]).length +
      (mfaCheckbox.checked ? 1 : 0);

    progress.value = completed;

    progressLabel.textContent =
      `${completed} of 6 security practices completed`;

    const changed = savedItems !== null &&
      keys.some(key => items[key] !== savedItems[key]);

    saveButton.disabled =
      saving || savedItems === null || !changed;

    if (changed && !saving) {
      status.textContent = "You have unsaved changes.";
    }
  }

  function applyChecklist(data) {
    mfaCheckbox.checked = data.mfaEnabled === true;

    for (const key of keys) {
      fields[key].checked = data.items?.[key] === true;
    }

    savedItems = currentItems();
    updateProgress();
  }

  async function loadChecklist() {
    status.textContent = "Loading your checklist...";

    try {
      const response = await fetch("/api/checklist", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      });

      if (response.status === 401) {
        window.location.replace("login.html");
        return;
      }

      if (!response.ok) {
        throw new Error("Unable to load checklist.");
      }

      const data = await response.json();

      applyChecklist(data);
      status.textContent = "Checklist loaded.";

    } catch (error) {
      console.error("Checklist load error:", error.message);
      status.textContent =
        "Could not load your checklist. Please refresh.";
    }
  }

  for (const key of keys) {
    fields[key].addEventListener(
      "change",
      updateProgress
    );
  }

  saveButton.addEventListener("click", async () => {
    if (saving || savedItems === null) return;

    saving = true;
    saveButton.disabled = true;
    status.textContent = "Saving checklist...";

    try {
      const response = await fetch(
        "/api/checklist/update",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          credentials: "same-origin",
          body: JSON.stringify({
            items: currentItems()
          })
        }
      );

      if (response.status === 401) {
        window.location.replace("login.html");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to save checklist."
        );
      }

      applyChecklist(data);

      status.textContent =
        "Security checklist saved successfully!";

    } catch (error) {
      console.error("Checklist save error:", error.message);
      status.textContent = error.message;

    } finally {
      saving = false;
      updateProgress();
    }
  });

  loadChecklist();
});
