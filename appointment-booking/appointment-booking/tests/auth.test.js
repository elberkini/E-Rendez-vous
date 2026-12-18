const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage, useSupabase } = require("./helpers");

async function setup(t, options = {}) {
  const page = createPage("staff-login.html");
  t.after(() => page.close());
  const supabase = useSupabase(page, options);
  let submitHandler;
  const form = page.dom.window.document.getElementById("loginForm");
  form.addEventListener = (type, listener) => {
    if (type === "submit") submitHandler = listener;
  };
  page.loadScript("auth.js");
  await page.runReady();
  return { page, supabase, submit: submitHandler };
}

test("login validation and authentication errors are shown and the button resets", async (t) => {
  const { page, submit } = await setup(t, {
    rpc: { signInWithPassword: async () => ({ error: { message: "invalid" } }) },
  });
  const win = page.dom.window;
  const preventDefault = () => {};

  await submit({ preventDefault });
  assert.match(win.document.getElementById("loginError").textContent, /إدخال البريد الإلكتروني/);

  win.document.getElementById("email").value = "agent@example.test";
  win.document.getElementById("password").value = "wrong";
  await submit({ preventDefault });
  assert.match(win.document.getElementById("loginError").textContent, /غير صحيحة/);
  assert.equal(win.document.getElementById("loginBtn").disabled, false);
});

test("login signs out when staff authorization is invalid or missing", async (t) => {
  let context = { data: null, error: new Error("not registered") };
  const { page, supabase, submit } = await setup(t, {
    rpc: {
      get_staff_context: () => context,
      signInWithPassword: async () => ({ data: { user: { id: "u" } }, error: null }),
    },
  });
  const win = page.dom.window;
  win.document.getElementById("email").value = "agent@example.test";
  win.document.getElementById("password").value = "secret";

  await submit({ preventDefault() {} });
  assert.match(win.document.getElementById("loginError").textContent, /صلاحيات الحساب/);
  assert.equal(supabase.calls.some((call) => call.rpc === "signOut"), true);

  context = { data: null, error: null };
  await submit({ preventDefault() {} });
  assert.match(win.document.getElementById("loginError").textContent, /في انتظار التفعيل/);
});

test("inactive and unassigned staff are signed out and shown the pending message", async (t) => {
  let context = { data: { role: "staff", is_active: false, service_id: null }, error: null };
  const { page, supabase, submit } = await setup(t, {
    rpc: {
      get_staff_context: () => context,
      signInWithPassword: async () => ({ data: { user: { id: "u" } }, error: null }),
    },
  });
  const win = page.dom.window;
  win.document.getElementById("email").value = "agent@example.test";
  win.document.getElementById("password").value = "secret";

  await submit({ preventDefault() {} });
  assert.match(win.document.getElementById("loginError").textContent, /في انتظار التفعيل/);
  assert.equal(supabase.calls.filter((call) => call.rpc === "signOut").length, 1);

  context = { data: { role: "staff", is_active: true, service_id: null }, error: null };
  win.document.documentElement.lang = "fr";
  await submit({ preventDefault() {} });
  assert.match(win.document.getElementById("loginError").textContent, /en attente d'activation/);
  assert.equal(supabase.calls.filter((call) => call.rpc === "signOut").length, 2);
});

test("unexpected login failures are handled without leaving the button disabled", async (t) => {
  const { page, submit } = await setup(t, {
    rpc: {
      signInWithPassword: async () => {
        throw new Error("offline");
      },
    },
  });
  const win = page.dom.window;
  win.document.getElementById("email").value = "agent@example.test";
  win.document.getElementById("password").value = "secret";

  await submit({ preventDefault() {} });
  assert.match(win.document.getElementById("loginError").textContent, /خطأ غير متوقع/);
  assert.equal(win.document.getElementById("loginBtn").disabled, false);
});
