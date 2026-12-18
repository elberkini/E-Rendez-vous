document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("signupForm");
  const message = document.getElementById("signupMessage");
  const submitButton = document.getElementById("signupBtn");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage("");

    const fullName = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;
    const passwordConfirmation = document.getElementById("signupPasswordConfirm").value;

    if (fullName.length < 2 || fullName.length > 120) {
      showMessage("invalidName");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showMessage("invalidEmail");
      return;
    }
    if (password.length < 8) {
      showMessage("weakPassword");
      return;
    }
    if (password !== passwordConfirmation) {
      showMessage("passwordMismatch");
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = localized(
      "جاري إنشاء الحساب...",
      "Création du compte…",
    );

    try {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });

      if (error) {
        console.error("Signup error:", {
          status: error.status || null,
          message: error.message || null,
          code: error.code || null,
          details: error.details || null,
          hint: error.hint || null,
        });
        showMessage(classifySignupError(error));
        return;
      }

      if (data?.session) {
        const { error: signOutError } = await supabaseClient.auth.signOut();
        if (signOutError) {
          console.error("Could not sign out after signup:", signOutError);
        }
      }

      showMessage("success");
    } catch (error) {
      console.error("Unexpected signup error:", {
        status: error?.status || null,
        message: error?.message || String(error),
        code: error?.code || null,
        details: error?.details || null,
        hint: error?.hint || null,
      });
      showMessage(classifySignupError(error));
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = localized("إنشاء الحساب", "Créer le compte");
    }
  });

  function showMessage(type) {
    const content = {
      success: [
        "تم إنشاء الحساب. يجب على الإدارة تفعيله قبل تسجيل الدخول لأول مرة.",
        "Compte créé. Il doit être activé par l'administration avant votre première connexion.",
      ],
      invalidName: ["الاسم الكامل يجب أن يتكون من 2 إلى 120 حرفًا.", "Le nom complet doit contenir entre 2 et 120 caractères."],
      invalidEmail: ["يرجى إدخال بريد إلكتروني صالح.", "Veuillez saisir une adresse e-mail valide."],
      weakPassword: ["يجب أن تتكون كلمة السر من 8 أحرف على الأقل.", "Le mot de passe doit contenir au moins 8 caractères."],
      passwordMismatch: ["كلمتا السر غير متطابقتين.", "Les mots de passe ne correspondent pas."],
      emailExists: ["هذا البريد الإلكتروني مستخدم بالفعل.", "Cette adresse e-mail est déjà utilisée."],
      rateLimit: [
        "تم تجاوز الحد المسموح لمحاولات إنشاء الحساب. انتظر قليلًا قبل إعادة المحاولة، وإذا استمرت المشكلة فتواصل مع مسؤول Supabase.",
        "La limite de tentatives de création de compte est atteinte. Attendez avant de réessayer ; si le problème persiste, contactez l’administrateur Supabase.",
      ],
      network: ["تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.", "Impossible de contacter le serveur. Vérifiez votre connexion Internet et réessayez."],
      generic: ["تعذر إنشاء الحساب. حاول مرة أخرى.", "Impossible de créer le compte. Veuillez réessayer."],
    }[type];

    if (!type) {
      message.hidden = true;
      message.textContent = "";
      return;
    }

    message.className = type === "success" ? "alert alert-warning" : "alert alert-danger";
    message.textContent = localized(content[0], content[1]);
    message.hidden = false;
  }

  function classifySignupError(error) {
    const description = `${error?.code || ""} ${error?.message || ""}`.toLowerCase();
    if (
      error?.status === 429
      || /over_email_send_rate_limit|rate.?limit|too many requests/.test(description)
    ) {
      return "rateLimit";
    }
    if (/already registered|already exists|email.*(used|exists)|user_already_exists/.test(description)) {
      return "emailExists";
    }
    if (/weak_password|password.*(weak|short|least|characters)/.test(description)) {
      return "weakPassword";
    }
    if (
      error?.name === "TypeError"
      || /network|fetch|offline|load failed/.test(description)
    ) {
      return "network";
    }
    return "generic";
  }

  function localized(arabic, french) {
    return document.documentElement.lang === "fr" ? french : arabic;
  }
});
