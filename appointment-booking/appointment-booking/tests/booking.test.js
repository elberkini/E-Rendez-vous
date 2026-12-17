const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage, useSupabase } = require("./helpers");

async function setup(t, options = {}) {
  const page = createPage("booking.html");
  t.after(() => page.close());
  const supabase = useSupabase(page, options);
  page.loadScript("booking.js");
  await page.runReady();
  return { page, supabase };
}

test("service selection, work-day validation, slot loading, and slot selection work", async (t) => {
  const { page, supabase } = await setup(t, {
    tables: {
      services: [{ id: "s1", name: "Registry", is_active: true, requires_booking: true }],
    },
    rpc: {
      get_available_slots: {
        data: [
          { slot_time: "09:00:00", capacity: 2, taken: 0, available: 2 },
          { slot_time: "09:30:00", capacity: 1, taken: 1, available: 0 },
        ],
        error: null,
      },
    },
  });
  const win = page.dom.window;
  const service = { id: "s1", work_days: { mon: true } };
  page.set("services", [service]);
  page.set("currentService", service);
  win.document.getElementById("serviceSelect").value = "s1";
  win.document.getElementById("dateInput").value = "2026-12-20";

  page.get("onServiceChange")();
  assert.equal(win.document.getElementById("slotsWrap").style.display, "none");

  page.get("onDateChange")();
  assert.match(win.document.getElementById("dateHint").textContent, /عطلة/);

  page.set("currentService", { id: "s1", work_days: { sun: true } });
  page.get("onDateChange")();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(supabase.calls.some((call) => call.rpc === "get_available_slots"), true);
  assert.equal(win.document.querySelectorAll(".slot-btn").length, 2);
  assert.equal(win.document.querySelectorAll(".slot-btn[disabled]").length, 1);
  win.document.querySelector(".slot-btn:not([disabled])").click();
  assert.equal(page.get("selectedTime"), "09:00");
});

test("service loading and slot requests display success, empty and error states", async (t) => {
  let slotError = false;
  const { page } = await setup(t, {
    tables: {
      services: [{ id: "s1", name: "État civil", is_active: true, requires_booking: true }],
    },
    rpc: {
      get_available_slots: () => slotError
        ? { data: null, error: new Error("offline") }
        : { data: [], error: null },
    },
  });
  const win = page.dom.window;

  await page.get("loadServicesIntoSelect")();
  assert.match(win.document.getElementById("serviceSelect").innerHTML, /État civil/);
  page.set("currentService", { id: "s1", work_days: { sun: true } });
  win.document.getElementById("dateInput").value = "2026-12-20";
  await page.get("loadSlotsForDate")();
  assert.match(win.document.getElementById("slotsGrid").textContent, /لا توجد أوقات/);

  slotError = true;
  await page.get("loadSlotsForDate")();
  assert.match(win.document.getElementById("slotsGrid").textContent, /تعذر تحميل الأوقات/);
  page.set("currentSlots", []);
  page.get("renderSlots")();
  assert.match(win.document.getElementById("slotsGrid").textContent, /لا توجد أوقات/);
});

test("booking validation rejects missing and invalid fields before making a request", async (t) => {
  const { page, supabase } = await setup(t);
  const win = page.dom.window;
  const error = win.document.getElementById("formError");
  await page.get("submitBooking")();
  assert.match(error.textContent, /اختيار المصلحة/);

  page.set("currentService", { id: "s1" });
  await page.get("submitBooking")();
  assert.match(error.textContent, /الاسم الكامل/);

  win.document.getElementById("fullName").value = "A";
  win.document.getElementById("cin").value = "AB1234";
  win.document.getElementById("dateInput").value = "2026-12-20";
  page.set("selectedTime", "09:00");
  await page.get("submitBooking")();
  assert.match(error.textContent, /الاسم الكامل غير صالح/);

  win.document.getElementById("fullName").value = "Amina";
  win.document.getElementById("cin").value = "!";
  await page.get("submitBooking")();
  assert.match(error.textContent, /رقم البطاقة الوطنية غير صالح/);

  win.document.getElementById("cin").value = "AB12345";
  win.document.getElementById("dateInput").value = "";
  await page.get("submitBooking")();
  assert.match(error.textContent, /اختيار اليوم/);
  win.document.getElementById("dateInput").value = "2026-12-20";
  page.set("selectedTime", null);
  await page.get("submitBooking")();
  assert.match(error.textContent, /اختيار الوقت المتاح/);
  assert.equal(supabase.calls.some((call) => call.rpc === "book_appointment"), false);
  assert.equal(page.get("escapeHtmlBooking")("<img>"), "&lt;img&gt;");
});

test("booking submission reports slot-full and request failures and restores the button", async (t) => {
  let response = { data: null, error: { message: "SLOT_FULL" } };
  const { page, supabase } = await setup(t, { rpc: { book_appointment: () => response } });
  const win = page.dom.window;
  page.set("currentService", { id: "s1" });
  page.set("selectedTime", "09:00");
  win.document.getElementById("fullName").value = "Amina Test";
  win.document.getElementById("cin").value = "AB12345";
  win.document.getElementById("dateInput").value = "2026-12-20";

  await page.get("submitBooking")();
  assert.match(win.document.getElementById("formError").textContent, /امتلأ للتو/);
  assert.equal(win.document.getElementById("submitBtn").disabled, false);
  assert.equal(supabase.calls.some((call) => call.rpc === "book_appointment"), true);

  response = { data: null, error: new Error("offline") };
  await page.get("submitBooking")();
  assert.match(win.document.getElementById("formError").textContent, /تعذر إتمام الحجز/);
});
