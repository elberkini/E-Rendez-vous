const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage, useSupabase } = require("./helpers");

async function setup(t, options = {}) {
  const page = createPage("staff-signup.html");
  t.after(() => page.close());
  const supabase = useSupabase(page, options);
  let submitHandler;
  page.dom.window.document.getElementById("signupForm").addEventListener = (type, listener) => {
    if (type === "submit") submitHandler = listener;
  };
  page.loadScript("staff-signup.js");
  await page.runReady();
  return { page, supabase, submit: submitHandler };
}

function fillForm(page, {
  name = "Amina Agent",
  email = "amina@example.test",
  password = "secure-pass-123",
  confirmation = password,
} = {}) {
  const document = page.dom.window.document;
  document.getElementById("signupName").value = name;
  document.getElementById("signupEmail").value = email;
  document.getElementById("signupPassword").value = password;
  document.getElementById("signupPasswordConfirm").value = confirmation;
}

test("signup validates name, email, password length and confirmation before auth call", async (t) => {
  const { page, supabase, submit } = await setup(t);
  const message = page.dom.window.document.getElementById("signupMessage");

  fillForm(page, { name: "A" });
  await submit({ preventDefault() {} });
  assert.match(message.textContent, /2 إلى 120/);

  fillForm(page, { email: "not-an-email" });
  await submit({ preventDefault() {} });
  assert.match(message.textContent, /بريد إلكتروني صالح/);

  fillForm(page, { password: "short", confirmation: "short" });
  await submit({ preventDefault() {} });
  assert.match(message.textContent, /8 أحرف على الأقل/);

  fillForm(page, { confirmation: "different-pass" });
  await submit({ preventDefault() {} });
  assert.match(message.textContent, /غير متطابقتين/);
  assert.equal(supabase.calls.some((call) => call.rpc === "signUp"), false);
});

test("signup sends only full_name metadata and reports the pending-approval success", async (t) => {
  const { page, supabase, submit } = await setup(t);
  fillForm(page, { name: "  Amina Agent  " });

  await submit({ preventDefault() {} });

  const signupCall = supabase.calls.find((call) => call.rpc === "signUp");
  assert.equal(signupCall.credentials.email, "amina@example.test");
  assert.equal(signupCall.credentials.password, "secure-pass-123");
  assert.deepEqual({ ...signupCall.credentials.options.data }, { full_name: "Amina Agent" });
  assert.deepEqual(Object.keys(signupCall.credentials.options.data), ["full_name"]);
  assert.match(page.dom.window.document.getElementById("signupMessage").textContent, /تم إنشاء الحساب/);
});

test("signup localizes success and signs out when signup immediately creates a session", async (t) => {
  const { page, supabase, submit } = await setup(t, {
    rpc: {
      signUp: {
        data: { user: { id: "new-user" }, session: { access_token: "mock" } },
        error: null,
      },
    },
  });
  page.dom.window.document.documentElement.lang = "fr";
  fillForm(page);

  await submit({ preventDefault() {} });

  assert.match(
    page.dom.window.document.getElementById("signupMessage").textContent,
    /Compte créé\. Il doit être activé par l'administration avant votre première connexion\./,
  );
  assert.equal(supabase.calls.some((call) => call.rpc === "signOut"), true);
});

test("signup classifies duplicate email, weak password, network and unexpected errors", async (t) => {
  let signupError = { message: "User already registered" };
  const { page, submit } = await setup(t, {
    rpc: { signUp: () => ({ data: null, error: signupError }) },
  });
  fillForm(page);

  await submit({ preventDefault() {} });
  assert.match(page.dom.window.document.getElementById("signupMessage").textContent, /مستخدم بالفعل/);

  signupError = { code: "weak_password", message: "Password is too weak" };
  await submit({ preventDefault() {} });
  assert.match(page.dom.window.document.getElementById("signupMessage").textContent, /8 أحرف على الأقل/);

  signupError = new TypeError("Failed to fetch");
  await submit({ preventDefault() {} });
  assert.match(page.dom.window.document.getElementById("signupMessage").textContent, /تعذر الاتصال بالخادم/);

  signupError = { message: "unexpected" };
  page.dom.window.document.documentElement.lang = "fr";
  await submit({ preventDefault() {} });
  assert.match(page.dom.window.document.getElementById("signupMessage").textContent, /Impossible de créer le compte/);
  assert.equal(page.dom.window.document.getElementById("signupBtn").disabled, false);
});

test("signup explains when Supabase rate-limits registration", async (t) => {
  const { page, submit } = await setup(t, {
    rpc: {
      signUp: () => ({
        data: null,
        error: { status: 429, message: "Too many requests" },
      }),
    },
  });
  page.dom.window.document.documentElement.lang = "fr";
  fillForm(page);

  await submit({ preventDefault() {} });

  assert.match(
    page.dom.window.document.getElementById("signupMessage").textContent,
    /limite de tentatives.*Attendez avant de réessayer.*administrateur Supabase/,
  );
});
