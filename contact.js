(() => {
  const form = document.querySelector("#contact-form");
  if (!form) return;

  const widgetEl = document.querySelector("#turnstile-widget");
  const statusEl = document.querySelector("#contact-status");
  const submitEl = document.querySelector("#contact-submit");
  const fallbackLink = document.querySelector("#contact-email-fallback");
  const endpoint = (form.dataset.endpoint || "").trim();
  const sitekey = widgetEl?.dataset.sitekey || "";
  let widgetId = null;

  function setStatus(message, state) {
    if (!statusEl) return;
    statusEl.textContent = message;
    if (state) statusEl.dataset.state = state;
    else delete statusEl.dataset.state;
  }

  function renderWidget() {
    if (!window.turnstile || !widgetEl || !sitekey || widgetId !== null) return;
    widgetId = window.turnstile.render(widgetEl, {
      sitekey,
      action: "contact",
      theme: "dark",
      callback: () => {
        if (statusEl?.dataset.state === "error") setStatus("", "");
      },
      "expired-callback": () => {
        setStatus("Verification expired. Please complete it again.", "error");
      },
      "error-callback": () => {
        setStatus("Verification failed. Please try again or email me directly.", "error");
      },
    });
  }

  const turnstileScript = document.querySelector(
    'script[src*="challenges.cloudflare.com/turnstile"]'
  );
  if (window.turnstile) renderWidget();
  else if (turnstileScript) turnstileScript.addEventListener("load", renderWidget);
  else window.addEventListener("load", renderWidget);

  function buildMailto(name, email, message) {
    const subject = encodeURIComponent(`Website contact from ${name || "visitor"}`);
    const body = encodeURIComponent(
      `${message}\n\nFrom: ${name || "Visitor"} <${email || "not provided"}>`
    );
    return `mailto:logicsheikh@atomicmail.io?subject=${subject}&body=${body}`;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const message = String(data.get("message") || "").trim();

    if (!endpoint) {
      if (fallbackLink) fallbackLink.href = buildMailto(name, email, message);
      setStatus(
        "Online form delivery is not connected yet. Use the email button below - your message has been prefilled.",
        "error"
      );
      return;
    }

    if (!window.turnstile || widgetId === null) {
      setStatus("Verification is still loading. Please wait a moment and try again.", "error");
      return;
    }

    const token = window.turnstile.getResponse(widgetId);
    if (!token) {
      setStatus("Please complete the verification first.", "error");
      return;
    }

    const payload = new URLSearchParams({
      name,
      email,
      message,
      "cf-turnstile-response": token,
    });

    submitEl.disabled = true;
    setStatus("Sending...", "");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        body: payload,
      });
      let result = null;
      try {
        result = await response.json();
      } catch {
        result = null;
      }
      if (!response.ok || !result?.ok) {
        throw new Error(result?.error || "Request failed");
      }
      form.reset();
      setStatus("Message sent. Thank you!", "success");
    } catch {
      setStatus(
        "Could not send the message. Please try again or email logicsheikh@atomicmail.io.",
        "error"
      );
    } finally {
      submitEl.disabled = false;
      if (window.turnstile && widgetId !== null) window.turnstile.reset(widgetId);
    }
  });
})();
