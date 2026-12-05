window.Memora = window.Memora || {};
window.Memora.services = window.Memora.services || {};

window.Memora.services.contextGenerator = {
  DEFAULT_BACKEND_URL: "http://127.0.0.1:8000",

  getSettings: () => {
    return new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(
          {
            backendUrl: window.Memora.services.contextGenerator.DEFAULT_BACKEND_URL,
            apiToken: ""
          },
          (items) => {
            resolve({
              backendUrl: (items.backendUrl || window.Memora.services.contextGenerator.DEFAULT_BACKEND_URL)
                .trim()
                .replace(/\/+$/, ""),
              apiToken: (items.apiToken || "").trim()
            });
          }
        );
      } else {
        resolve({
          backendUrl: window.Memora.services.contextGenerator.DEFAULT_BACKEND_URL,
          apiToken: ""
        });
      }
    });
  },

  saveSettings: (backendUrl, apiToken) => {
    const cleanUrl = (backendUrl || window.Memora.services.contextGenerator.DEFAULT_BACKEND_URL)
      .trim()
      .replace(/\/+$/, "");
    const cleanToken = (apiToken || "").trim();

    return new Promise((resolve, reject) => {
      if (!/^https?:\/\/.+/i.test(cleanUrl)) {
        reject(new Error("Backend URL must start with http:// or https://"));
        return;
      }

      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set(
          { backendUrl: cleanUrl, apiToken: cleanToken },
          () => {
            if (chrome.runtime && chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else {
              resolve({ backendUrl: cleanUrl, apiToken: cleanToken });
            }
          }
        );
      } else {
        resolve({ backendUrl: cleanUrl, apiToken: cleanToken });
      }
    });
  },

  generateObject: async (normalizedData, compressionMode = "balanced") => {
    if (!normalizedData || !Array.isArray(normalizedData.messages) || normalizedData.messages.length === 0) {
      throw new Error("No conversation messages found to summarize.");
    }

    const { backendUrl, apiToken } = await window.Memora.services.contextGenerator.getSettings();
    if (!/^https?:\/\/.+/i.test(backendUrl)) {
      throw new Error("Invalid backend URL configured in Backend Settings.");
    }

    const headers = {
      "Content-Type": "application/json"
    };
    if (apiToken) {
      headers["X-API-Key"] = apiToken;
    }

    const payload = {
      conversationTitle: normalizedData.conversationTitle || "Untitled Conversation",
      messages: normalizedData.messages.slice(-500),
      compressionMode: compressionMode || "balanced"
    };

    let response;
    try {
      response = await fetch(`${backendUrl}/api/v1/context/generate`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload)
      });
    } catch (networkErr) {
      throw new Error(`Could not reach backend at ${backendUrl}. Ensure the server is running.`);
    }

    if (!response.ok) {
      let detail = `Backend returned HTTP ${response.status}`;
      try {
        const errBody = await response.json();
        if (errBody && errBody.detail) {
          detail = typeof errBody.detail === "string" ? errBody.detail : JSON.stringify(errBody.detail);
        }
      } catch (_) {
        // Ignore non-JSON error responses
      }
      throw new Error(detail);
    }

    const data = await response.json();
    return {
      overview: Array.isArray(data.overview) ? data.overview : [],
      requirements: Array.isArray(data.requirements) ? data.requirements : [],
      techStack: new Set(Array.isArray(data.techStack) ? data.techStack : []),
      architecture: Array.isArray(data.architecture) ? data.architecture : [],
      decisions: Array.isArray(data.decisions) ? data.decisions : [],
      constraints: Array.isArray(data.constraints) ? data.constraints : [],
      completedWork: Array.isArray(data.completedWork) ? data.completedWork : [],
      errors: Array.isArray(data.errors) ? data.errors : [],
      pendingTasks: Array.isArray(data.pendingTasks) ? data.pendingTasks : [],
      nextStep: typeof data.nextStep === "string" ? data.nextStep : ""
    };
  }
};
