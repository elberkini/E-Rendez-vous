document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("loginForm");
  const loginError = document.getElementById("loginError");
  const loginBtn = document.getElementById("loginBtn");

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault(); // منع إعادة تحميل الصفحة

      // إعادة تصفير رسالة الخطأ
      if (loginError) {
        loginError.textContent = "";
        loginError.style.color = "red";
      }

      const emailInput = document.getElementById("email");
      const passwordInput = document.getElementById("password");

      const email = emailInput ? emailInput.value.trim() : "";
      const password = passwordInput ? passwordInput.value.trim() : "";

      if (!email || !password) {
        showError("يرجى إدخال البريد الإلكتروني وكلمة السر.");
        return;
      }

      // تغيير حالة الزر أثناء التحميل
      if (loginBtn) {
        loginBtn.disabled = true;
        loginBtn.textContent = "جاري التحقق...";
      }

      try {
        // 1. تسجيل الدخول عبر Supabase Auth
        const { data: authData, error: authError } = await supabaseClient.auth.signInWithPassword({
          email,
          password,
        });

        if (authError) {
          console.error("Auth Error:", authError.message);
          showError("البريد الإلكتروني أو كلمة السر غير صحيحة.");
          resetBtn();
          return;
        }

        const { data: staff, error: staffError } = await supabaseClient.rpc("get_staff_context");

        if (staffError) {
          await supabaseClient.auth.signOut();
          showError("تعذر التحقق من صلاحيات الحساب.");
          resetBtn();
          return;
        }
        if (!staff || !staff.is_active || (staff.role === "staff" && !staff.service_id)) {
          await supabaseClient.auth.signOut();
          showError(
            "حسابك في انتظار التفعيل من قبل الإدارة.",
            "Votre compte est en attente d'activation par l'administration.",
          );
          resetBtn();
          return;
        }

        // 3. التوجيه المباشر بناءً على دور المستخدم
        if (staff.role === "super_admin") {
          location.href = "admin.html";
        } else if (staff.role === "staff" && staff.service_id) {
          location.href = "staff.html";
        } else {
          await supabaseClient.auth.signOut();
          showError("لا يملك هذا الحساب صلاحية الدخول.", "Ce compte n'est pas autorisé à se connecter.");
          resetBtn();
        }

      } catch (err) {
        console.error("Unexpected Error:", err);
        showError("حدث خطأ غير متوقع، حاول مجدداً.");
        resetBtn();
      }
    });
  }

  function showError(msg, frenchMessage = msg) {
    if (loginError) {
      loginError.textContent = document.documentElement.lang === "fr" ? frenchMessage : msg;
    } else {
      alert(document.documentElement.lang === "fr" ? frenchMessage : msg);
    }
  }

  function resetBtn() {
    if (loginBtn) {
      loginBtn.disabled = false;
      loginBtn.textContent = "تسجيل الدخول";
    }
  }
});