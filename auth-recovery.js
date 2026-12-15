export async function requestPasswordReset(auth, email, redirectTo) {
  const result = await auth.requestPasswordReset({ email, redirectTo });
  if (result?.error) throw new Error(result.error.message || "Unable to request a password reset.");
  return result?.data ?? null;
}

export async function completePasswordReset(auth, newPassword, token) {
  if (typeof token !== "string" || token.length < 16) throw new Error("This reset link is invalid or has expired. Request a new password reset email.");
  if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 128) {
    throw new Error("Your new password must be between 8 and 128 characters.");
  }
  const result = await auth.resetPassword({ newPassword, token });
  if (result?.error) throw new Error(result.error.message || "Unable to reset your password. Request a new reset link.");
  return result?.data ?? null;
}

export function mountAuthRecovery(auth, { formId, emailInputId, messageId }) {
  const loginForm = document.getElementById(formId);
  const emailInput = document.getElementById(emailInputId);
  if (!loginForm || !emailInput) return;

  const root = document.createElement("div");
  root.className = "auth-recovery";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "secondary";
  toggle.textContent = "Forgot password?";
  const panel = document.createElement("section");
  panel.className = "panel hidden";
  panel.setAttribute("aria-label", "Password recovery");
  const heading = document.createElement("h3");
  heading.textContent = "Reset your password";
  const help = document.createElement("p");
  help.className = "muted";
  help.textContent = "Enter your account email address. If an account exists, we will send a secure reset link.";
  const email = document.createElement("input");
  email.type = "email";
  email.required = true;
  email.autocomplete = "email";
  email.maxLength = 254;
  email.setAttribute("aria-label", "Account email address");
  const send = document.createElement("button");
  send.type = "button";
  send.textContent = "Send reset link";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const back = document.createElement("button");
  back.type = "button";
  back.className = "secondary";
  back.textContent = "Back to sign in";
  const actions = document.createElement("div");
  actions.className = "actions";
  actions.append(send, back);
  const field = document.createElement("div");
  field.className = "field";
  const label = document.createElement("label");
  label.textContent = "Email address";
  field.append(label, email);
  panel.append(heading, help, field, actions, status);
  root.append(toggle, panel);
  loginForm.insertAdjacentElement("afterend", root);

  toggle.addEventListener("click", () => {
    email.value = emailInput.value.trim();
    panel.classList.remove("hidden");
    toggle.classList.add("hidden");
    status.textContent = "";
    email.focus();
  });
  back.addEventListener("click", () => {
    panel.classList.add("hidden");
    toggle.classList.remove("hidden");
    status.textContent = "";
  });
  send.addEventListener("click", async () => {
    const address = email.value.trim();
    if (!address || !email.checkValidity()) {
      status.textContent = "Enter a valid email address.";
      return;
    }
    send.disabled = true;
    status.textContent = "Sending reset link…";
    try {
      await requestPasswordReset(auth, address, location.origin + "/reset-password.html");
      status.textContent = "If an account exists for that address, a password reset email will arrive shortly. Check your inbox and spam folder.";
    } catch (error) {
      status.textContent = error.message || "Unable to send a reset email. Please try again.";
    } finally {
      send.disabled = false;
    }
  });
}
