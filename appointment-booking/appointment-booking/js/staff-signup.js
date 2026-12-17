document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("signupForm");
  if (form) form.remove();

  const message = document.getElementById("signupDisabledMessage");
  if (message) message.style.display = "block";
});