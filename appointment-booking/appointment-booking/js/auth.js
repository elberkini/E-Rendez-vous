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
        if (!staff) {
          await supabaseClient.auth.signOut();
          showError("حسابك غير مسجل في قائمة الموظفين.");
          resetBtn();
          return;
        }

        // 3. التوجيه المباشر بناءً على دور المستخدم
        if (staff.role === "super_admin") {
          location.href = "admin.html";
        } else {
          location.href = "staff.html";
        }

      } catch (err) {
        console.error("Unexpected Error:", err);
        showError("حدث خطأ غير متوقع، حاول مجدداً.");
        resetBtn();
      }
    });
  }

  function showError(msg) {
    if (loginError) {
      loginError.textContent = msg;
    } else {
      alert(msg);
    }
  }

  function resetBtn() {
    if (loginBtn) {
      loginBtn.disabled = false;
      loginBtn.textContent = "تسجيل الدخول";
    }
  }
});