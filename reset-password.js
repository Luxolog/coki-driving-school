import { createAuthClient } from "https://esm.sh/@neon/auth";
import { completePasswordReset } from "./auth-recovery.js";

const auth = createAuthClient(location.origin + "/api/auth");
const form = document.getElementById("resetForm");
const message = document.getElementById("resetMessage");
const button = document.getElementById("resetButton");
const params = new URLSearchParams(location.search);
const token = params.get("token");
const errorCode = params.get("error");
if (token) history.replaceState(null, "", location.pathname);
if (!token || errorCode) {
  form.hidden = true;
  message.className = "message error";
  message.textContent = "This password reset link is invalid or expired. Return to sign in and request a new link.";
}
form.addEventListener("submit", async event => {
  event.preventDefault();
  const password = document.getElementById("newPassword").value;
  const confirmation = document.getElementById("confirmPassword").value;
  if (password !== confirmation) {
    message.className = "message error";
    message.textContent = "The passwords do not match.";
    return;
  }
  button.disabled = true;
  message.className = "message";
  message.textContent = "Updating your password…";
  try {
    await completePasswordReset(auth, password, token);
    form.hidden = true;
    message.className = "message";
    message.textContent = "Your password has been updated. Existing sessions have been revoked. You can now sign in with your new password.";
  } catch (error) {
    message.className = "message error";
    message.textContent = error.message || "Unable to reset your password. Request a new reset link.";
  } finally {
    button.disabled = false;
  }
});
