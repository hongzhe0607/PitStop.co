(() => {
  const message = document.querySelector("#form-message");

  // ---- Forgot password: ask for a reset email ----
  const forgotForm = document.querySelector("#forgot-form");
  if (forgotForm) {
    forgotForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.textContent = "";
      const button = forgotForm.querySelector("button[type=submit]");
      button.disabled = true;
      const email = forgotForm.elements.email.value.trim();
      try {
        await window.PitstopApi.request("/api/password/forgot", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        document.querySelector("#sent-to").textContent = email;
        forgotForm.hidden = true;
        document.querySelector("#forgot-done").hidden = false;
      } catch (error) {
        message.textContent = error.message;
        button.disabled = false;
      }
    });
  }

  // ---- Reset password: choose a new one from the emailed link ----
  const resetForm = document.querySelector("#reset-form");
  if (resetForm) {
    const token = new URLSearchParams(window.location.search).get("token") || "";
    const show = (id) => {
      resetForm.hidden = true;
      document.querySelector("#reset-intro").hidden = true;
      document.querySelector(id).hidden = false;
    };

    (async () => {
      try {
        const { valid } = await window.PitstopApi.request(`/api/password/reset?token=${encodeURIComponent(token)}`);
        if (valid) {
          resetForm.hidden = false;
          resetForm.elements.password.focus();
        } else {
          show("#reset-expired");
        }
      } catch (error) {
        resetForm.hidden = false;
        message.textContent = error.message;
      }
    })();

    resetForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.textContent = "";
      const { password, confirm } = resetForm.elements;
      if (password.value !== confirm.value) {
        message.textContent = "The two passwords don't match. Type them again.";
        confirm.focus();
        return;
      }
      const button = resetForm.querySelector("button[type=submit]");
      button.disabled = true;
      try {
        await window.PitstopApi.request("/api/password/reset", {
          method: "POST",
          body: JSON.stringify({ token, password: password.value }),
        });
        window.PitstopApi.setUser(null);
        show("#reset-done");
      } catch (error) {
        message.textContent = error.message;
        button.disabled = false;
        if (/expired|already used/.test(error.message)) show("#reset-expired");
      }
    });
  }
})();
