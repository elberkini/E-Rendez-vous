const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage, useSupabase, waitForDom } = require("./helpers");

function setup(t, options = {}) {
  const page = createPage("admin.html");
  t.after(() => page.close());
  const supabase = useSupabase(page, options);
  page.loadScript("admin.js");
  return { page, supabase };
}

const service = (overrides = {}) => ({
  id: "s1",
  name: "Registry",
  is_active: true,
  requires_booking: true,
  work_days: { mon: true },
  hours_normal: { start: "09:00", end: "16:00" },
  hours_friday: { start: "09:00", end: "12:00" },
  ...overrides,
});

const staff = (overrides = {}) => ({
  id: "staff-1",
  full_name: "Amina",
  role: "staff",
  service_id: "s1",
  is_active: true,
  services: { name: "Registry" },
  ...overrides,
});

test("admin refreshes data, switches tabs, and renders dashboard statistics", async (t) => {
  const { page, supabase } = setup(t, {
    tables: {
      services: [service()],
      staff: [staff()],
      bookings: [
        { status: "attended", services: { name: "Registry" } },
        { status: "cancelled", services: { name: "Registry" } },
        { status: "confirmed", services: { name: "Registry" } },
        { status: "late", services: { name: "Public Works" } },
      ],
    },
  });
  const win = page.dom.window;

  await page.get("refreshAll")();
  assert.match(win.document.getElementById("slotServiceSelect").textContent, /Registry/);

  page.get("switchTab")("stats");
  await waitForDom();
  const cards = win.document.getElementById("statsCards");
  assert.match(cards.textContent, /4/);
  assert.match(win.document.getElementById("statsTableBody").textContent, /33%/);
  assert.match(win.document.getElementById("statsTableBody").textContent, /Public Works/);

  page.get("switchTab")("services");
  assert.equal(win.document.querySelector('[data-panel="services"]').style.display, "block");
  page.get("switchTab")("staff");
  assert.equal(win.document.querySelector('[data-panel="staff"]').style.display, "block");
  page.get("switchTab")("slots");
  await waitForDom();
  assert.equal(supabase.calls.some((call) => call.table === "slots"), true);

  page.get("renderStatsTab")();
  await waitForDom();
  page.get("renderServicesTab")();
  page.get("renderStaffTab")();
  assert.match(win.document.getElementById("servicesBody").textContent, /Registry/);
  assert.match(win.document.getElementById("staffBody").textContent, /Amina/);
});

test("admin services can be created, edited, toggled and deleted with validation", async (t) => {
  const { page, supabase } = setup(t, { tables: { services: [service()] } });
  const win = page.dom.window;
  await page.get("refreshAll")();
  page.get("renderServicesTab")();

  page.get("openServiceModal")("s1");
  assert.equal(win.document.getElementById("mName").value, "Registry");
  page.get("openServiceModal")(null);
  win.document.getElementById("mName").value = "X";
  await page.get("saveService")(null);
  assert.match(page.alerts.pop(), /اسم المصلحة غير صالح/);

  win.document.getElementById("mName").value = "New Service";
  win.document.getElementById("mHoursStart").value = "9am";
  await page.get("saveService")(null);
  assert.match(page.alerts.pop(), /ساعات العمل غير صالحة/);

  win.document.getElementById("mHoursStart").value = "09:00";
  win.document.getElementById("mHoursStart").value = "17:00";
  win.document.getElementById("mHoursEnd").value = "09:00";
  await page.get("saveService")(null);
  assert.match(page.alerts.pop(), /ساعة البداية قبل ساعة النهاية/);

  win.document.getElementById("mHoursStart").value = "09:00";
  win.document.getElementById("mHoursEnd").value = "16:00";
  await page.get("saveService")(null);
  assert.equal(supabase.store.services.some((row) => row.name === "New Service"), true);
  assert.equal(win.document.getElementById("modalRoot").innerHTML, "");

  await page.get("toggleService")("s1");
  assert.equal(supabase.store.services.find((row) => row.id === "s1").is_active, false);
  await page.get("deleteService")("s1");
  assert.equal(supabase.store.services.some((row) => row.id === "s1"), false);
});

test("slot management validates inputs, renders rows, updates capacity and deletes", async (t) => {
  const { page, supabase } = setup(t, {
    tables: {
      services: [service()],
      slots: [{ id: "slot-1", service_id: "s1", slot_time: "09:00:00", capacity: 5 }],
    },
  });
  const win = page.dom.window;
  await page.get("refreshAll")();
  const serviceSelect = win.document.getElementById("slotServiceSelect");
  serviceSelect.value = "s1";

  await page.get("renderSlotsTab")();
  assert.match(win.document.getElementById("slotsBody").textContent, /09:00/);
  serviceSelect.value = "";
  await page.get("renderSlotsTab")();
  assert.match(win.document.getElementById("slotsBody").textContent, /اختر مصلحة/);
  serviceSelect.value = "s1";

  win.document.getElementById("newSlotTime").value = "10:00";
  win.document.getElementById("newSlotCapacity").value = "101";
  await page.get("addSlot")();
  assert.match(page.alerts.pop(), /بين 1 و100/);
  win.document.getElementById("newSlotCapacity").value = "4";
  await page.get("addSlot")();
  assert.equal(supabase.store.slots.some((row) => row.slot_time === "10:00"), true);

  await page.get("renderSlotsTab")();
  const capInput = win.document.querySelector('[data-cap="slot-1"]');
  capInput.value = "8";
  win.document.querySelector('[data-save-cap="slot-1"]').click();
  await waitForDom();
  assert.equal(supabase.store.slots.find((row) => row.id === "slot-1").capacity, 8);

  await page.get("renderSlotsTab")();
  win.document.querySelector('[data-del-slot="slot-1"]').click();
  await waitForDom();
  assert.equal(supabase.store.slots.some((row) => row.id === "slot-1"), false);
});

test("staff management validates, creates, edits and toggles staff", async (t) => {
  const { page, supabase } = setup(t, {
    tables: { services: [service()], staff: [staff()] },
  });
  const win = page.dom.window;
  await page.get("refreshAll")();
  page.get("renderStaffTab")();
  assert.match(win.document.getElementById("staffBody").textContent, /Amina/);

  page.get("openStaffModal")();
  win.document.getElementById("sName").value = "New Agent";
  await page.get("saveStaff")();
  assert.match(page.alerts.pop(), /ملء الحقول المطلوبة/);

  win.document.getElementById("sUid").value = "00000000-0000-4000-8000-000000000001";
  win.document.getElementById("sService").value = "s1";
  await page.get("saveStaff")();
  assert.equal(supabase.store.staff.some((row) => row.full_name === "New Agent"), true);

  page.get("openEditStaffModal")("staff-1");
  win.document.getElementById("eName").value = "Updated Agent";
  win.document.getElementById("eService").value = "s1";
  win.document.getElementById("eSave").click();
  await waitForDom();
  assert.equal(supabase.store.staff.find((row) => row.id === "staff-1").full_name, "Updated Agent");

  page.get("renderStaffTab")();
  win.document.querySelector('[data-toggle-staff="staff-1"]').click();
  await waitForDom();
  assert.equal(supabase.store.staff.find((row) => row.id === "staff-1").is_active, false);

  page.get("closeModal")();
  assert.equal(win.document.getElementById("modalRoot").innerHTML, "");
  assert.equal(page.get("escapeHtmlAdmin")("<img>"), "&lt;img&gt;");
  assert.equal(page.get("escapeAttrAdmin")(`"'<>`), "&quot;&#39;&lt;&gt;");
});

test("admin database errors and staff role constraints are surfaced", async (t) => {
  const { page } = setup(t, {
    tables: { services: [service()], staff: [staff()] },
    queryResponder: (call) => {
      if (call.table === "bookings" || call.table === "slots") {
        return { data: null, error: new Error("offline") };
      }
      return null;
    },
  });
  const win = page.dom.window;
  await page.get("refreshAll")();
  await page.get("renderStatsTab")();
  assert.match(win.document.getElementById("statsCards").textContent, /تعذر تحميل الإحصائيات/);

  win.document.getElementById("slotServiceSelect").value = "s1";
  await page.get("renderSlotsTab")();
  assert.match(win.document.getElementById("slotsBody").textContent, /تعذر التحميل/);

  page.get("openServiceModal")(null);
  win.document.getElementById("mName").value = "Service";
  win.document.getElementById("mHoursStart").value = "18:00";
  win.document.getElementById("mHoursEnd").value = "08:00";
  await page.get("saveService")(null);
  assert.match(page.alerts.pop(), /ساعة البداية قبل ساعة النهاية/);

  page.get("openStaffModal")();
  win.document.getElementById("sUid").value = "invalid";
  win.document.getElementById("sName").value = "Admin User";
  await page.get("saveStaff")();
  assert.match(page.alerts.pop(), /معرّف المستخدم غير صالح/);

  win.document.getElementById("sUid").value = "00000000-0000-4000-8000-000000000001";
  win.document.getElementById("sRole").value = "super_admin";
  win.document.getElementById("sService").value = "s1";
  await page.get("saveStaff")();
  assert.match(page.alerts.pop(), /السوبر أدمين لا يرتبط بمصلحة/);

  page.get("openEditStaffModal")("staff-1");
  win.document.getElementById("eName").value = "Changed";
  win.document.getElementById("eRole").value = "staff";
  win.document.getElementById("eService").value = "";
  win.document.getElementById("eSave").click();
  await waitForDom();
  assert.match(page.alerts.pop(), /يجب ربط الموظف بمصلحة/);
});

test("pending staff requests are escaped, approved with a required service, and removable", async (t) => {
  const pendingRequest = {
    id: "pending-1",
    full_name: "<img src=x>",
    email: "<svg onload=alert(1)>",
    role: "staff",
    is_active: false,
    service_id: null,
    created_at: "2026-12-18T10:00:00.000Z",
  };
  const { page, supabase } = setup(t, {
    tables: {
      services: [
        service(),
        service({ id: "direct", name: "Direct only", requires_booking: false }),
      ],
      staff: [
        pendingRequest,
        { id: "pending-2", full_name: "Waiting Agent", role: "staff", is_active: false, service_id: null },
        staff({ id: "active-1", is_active: true }),
      ],
    },
    rpc: {
      reject_pending_staff_signup: ({ p_staff_id }, store) => {
        store.staff = store.staff.filter((row) => row.id !== p_staff_id);
        return { data: true, error: null };
      },
    },
  });
  const win = page.dom.window;

  await page.get("refreshAll")();
  page.get("renderPendingStaffTab")();
  const tbody = win.document.getElementById("pendingStaffBody");
  assert.equal(tbody.querySelectorAll("tr").length, 2);
  assert.equal(tbody.querySelector("img, svg"), null);
  assert.match(tbody.textContent, /<img src=x>/);
  assert.match(tbody.textContent, /<svg onload=alert\(1\)>/);
  assert.equal(tbody.querySelectorAll("option[value='direct']").length, 0);

  const firstRow = tbody.querySelector("tr");
  firstRow.querySelector("[data-approve-pending]").click();
  assert.match(page.alerts.pop(), /اختيار مصلحة/);
  assert.equal(supabase.calls.some((call) => call.table === "staff" && call.action === "update"), false);

  firstRow.querySelector(".pending-service-select").value = "s1";
  firstRow.querySelector("[data-approve-pending]").click();
  await waitForDom();
  const approval = supabase.calls.find((call) => call.table === "staff" && call.action === "update");
  assert.equal(approval.values.is_active, true);
  assert.equal(approval.values.service_id, "s1");
  assert.equal(supabase.store.staff.find((row) => row.id === "pending-1").is_active, true);
  assert.equal(tbody.querySelectorAll("tr").length, 1);

  tbody.querySelector("[data-delete-pending]").click();
  await waitForDom();
  assert.equal(supabase.store.staff.some((row) => row.id === "pending-2"), false);
  assert.match(tbody.textContent, /لا توجد طلبات تفعيل معلّقة/);
});

test("pending staff approval reports when the database updates no row", async (t) => {
  const { page } = setup(t, {
    tables: {
      services: [service()],
      staff: [{
        id: "pending-1",
        full_name: "Waiting Agent",
        role: "staff",
        is_active: false,
        service_id: null,
      }],
    },
    queryResponder: (call) => {
      if (call.table === "staff" && call.action === "update") {
        return { data: [], error: null };
      }
      return null;
    },
  });
  const tbody = page.dom.window.document.getElementById("pendingStaffBody");

  await page.get("refreshAll")();
  page.get("renderPendingStaffTab")();
  tbody.querySelector(".pending-service-select").value = "s1";
  tbody.querySelector("[data-approve-pending]").click();
  await waitForDom();

  assert.match(page.alerts.pop(), /لم يتم العثور على الحساب/);
  assert.match(tbody.textContent, /Waiting Agent/);
});
