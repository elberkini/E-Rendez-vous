// =========================================================
// admin.js — لوحة السوبر أدمين
// =========================================================

let me = null;
let servicesCache = [];
let staffCache = [];
let activeTab = "stats";

document.addEventListener("DOMContentLoaded", async () => {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) return (location.href = "staff-login.html");

  const { data: staff, error } = await supabaseClient.rpc("get_staff_context");

  if (error || !staff || staff.role !== "super_admin" || !staff.is_active) {
    await supabaseClient.auth.signOut();
    location.href = "staff-login.html";
    return;
  }

  me = staff;
  document.getElementById("whoText").innerHTML = `مرحبًا <b>${escapeHtmlAdmin(me.full_name)}</b> — سوبر أدمين`;
  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    location.href = "staff-login.html";
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.getElementById("addServiceBtn").addEventListener("click", () => openServiceModal(null));
  document.getElementById("addStaffBtn").addEventListener("click", () => openStaffModal(null));
  document.getElementById("slotServiceSelect").addEventListener("change", renderSlotsTab);
  document.getElementById("addSlotBtn").addEventListener("click", addSlot);

  await refreshAll();
  switchTab("stats");
});

async function refreshAll() {
  const [{ data: services }, { data: staffRows }] = await Promise.all([
    supabaseClient.from("services").select("*").order("name"),
    supabaseClient.from("staff").select("*, services(name)").order("full_name"),
  ]);
  servicesCache = services || [];
  staffCache = staffRows || [];

  document.getElementById("slotServiceSelect").innerHTML = servicesCache
    .map((s) => `<option value="${s.id}">${escapeHtmlAdmin(s.name)}</option>`)
    .join("");
}

function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll(".tab-panel").forEach((p) => (p.style.display = p.dataset.panel === tab ? "block" : "none"));

  if (tab === "stats") renderStatsTab();
  if (tab === "services") renderServicesTab();
  if (tab === "slots") renderSlotsTab();
  if (tab === "staff") renderStaffTab();
  if (tab === "pending") renderPendingStaffTab();
}

// ---------------------------------------------------------
// STATS
// ---------------------------------------------------------
async function renderStatsTab() {
  const wrap = document.getElementById("statsCards");
  const tableBody = document.getElementById("statsTableBody");
  wrap.innerHTML = `<p style="color:var(--muted)">جاري التحميل...</p>`;

  const { data: bookings, error } = await supabaseClient
    .from("bookings")
    .select("status, service_id, services(name)");

  if (error) {
    wrap.innerHTML = `<p style="color:var(--danger)">تعذر تحميل الإحصائيات.</p>`;
    return;
  }

  const total = bookings.length;
  const attended = bookings.filter((b) => b.status === "attended").length;
  const cancelled = bookings.filter((b) => b.status === "cancelled").length;
  const confirmedOrLate = bookings.filter((b) => b.status === "confirmed" || b.status === "late").length;

  wrap.innerHTML = `
    <div class="stat-card"><b>${total}</b><span>إجمالي المواعيد</span></div>
    <div class="stat-card"><b style="color:var(--success)">${attended}</b><span>الحضور</span></div>
    <div class="stat-card"><b style="color:var(--danger)">${cancelled}</b><span>الملغاة</span></div>
    <div class="stat-card"><b style="color:#1D4ED8">${confirmedOrLate}</b><span>في الانتظار</span></div>
  `;

  const byService = {};
  bookings.forEach((b) => {
    const key = b.services?.name || "—";
    byService[key] = byService[key] || { total: 0, attended: 0, cancelled: 0 };
    byService[key].total++;
    if (b.status === "attended") byService[key].attended++;
    if (b.status === "cancelled") byService[key].cancelled++;
  });

  tableBody.innerHTML = Object.entries(byService)
    .map(([name, s]) => {
      const rate = s.total ? Math.round((s.attended / s.total) * 100) : 0;
      return `<tr><td>${escapeHtmlAdmin(name)}</td><td>${s.total}</td><td>${s.attended}</td><td>${s.cancelled}</td><td>${rate}%</td></tr>`;
    })
    .join("") || `<tr><td colspan="5"><div class="empty-state">لا توجد بيانات بعد.</div></td></tr>`;
}

// ---------------------------------------------------------
// SERVICES
// ---------------------------------------------------------
function renderServicesTab() {
  const tbody = document.getElementById("servicesBody");
  tbody.innerHTML = servicesCache
    .map(
      (s) => `
    <tr>
      <td>${escapeHtmlAdmin(s.name)}</td>
      <td>${s.requires_booking ? "بحجز مسبق" : "دخول مباشر"}</td>
      <td><span class="status-badge ${s.is_active ? "status-attended" : "status-cancelled"}">${s.is_active ? "مفعّلة" : "معطّلة"}</span></td>
      <td>
        <div class="row-actions">
          <button class="btn-mini" data-edit="${s.id}">تعديل</button>
          <button class="btn-mini" data-toggle="${s.id}">${s.is_active ? "تعطيل" : "تفعيل"}</button>
          <button class="btn-mini" data-delete="${s.id}" style="color:var(--danger)">حذف</button>
        </div>
      </td>
    </tr>`
    )
    .join("") || `<tr><td colspan="4"><div class="empty-state">لا توجد مصالح.</div></td></tr>`;

  tbody.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => openServiceModal(b.dataset.edit)));
  tbody.querySelectorAll("[data-toggle]").forEach((b) => b.addEventListener("click", () => toggleService(b.dataset.toggle)));
  tbody.querySelectorAll("[data-delete]").forEach((b) => b.addEventListener("click", () => deleteService(b.dataset.delete)));
}

function openServiceModal(id) {
  const service = servicesCache.find((s) => s.id === id) || {
    name: "", requires_booking: true,
    work_days: { mon: true, tue: true, wed: true, thu: true, fri: true, sat: false, sun: false },
    hours_normal: { start: "09:00", end: "16:00" },
    hours_friday: { start: "09:00", end: "12:00" },
  };

  const days = [["mon","الاثنين"],["tue","الثلاثاء"],["wed","الأربعاء"],["thu","الخميس"],["fri","الجمعة"],["sat","السبت"],["sun","الأحد"]];

  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" id="modalBackdrop">
      <div class="modal">
        <h2>${id ? "تعديل المصلحة" : "إضافة مصلحة"}</h2>
        <div class="field"><label>اسم المصلحة</label><input id="mName" value="${escapeAttrAdmin(service.name)}"></div>
        <div class="field">
          <label><input type="checkbox" id="mRequiresBooking" ${service.requires_booking ? "checked" : ""}> تتطلب حجز موعد مسبق</label>
        </div>
        <div class="field">
          <label>أيام العمل</label>
          ${days.map(([k, label]) => `<label style="display:inline-block;margin-inline-end:12px;font-weight:400">
            <input type="checkbox" class="mDay" data-day="${k}" ${service.work_days?.[k] ? "checked" : ""}> ${label}</label>`).join("")}
        </div>
        <div class="field"><label>ساعات العمل العادية</label>
          <div style="display:flex;gap:8px">
            <input id="mHoursStart" value="${escapeAttrAdmin(service.hours_normal?.start || "09:00")}" placeholder="من">
            <input id="mHoursEnd" value="${escapeAttrAdmin(service.hours_normal?.end || "16:00")}" placeholder="إلى">
          </div>
        </div>
        <div class="field"><label>ساعات يوم الجمعة</label>
          <div style="display:flex;gap:8px">
            <input id="mFriStart" value="${escapeAttrAdmin(service.hours_friday?.start || "09:00")}" placeholder="من">
            <input id="mFriEnd" value="${escapeAttrAdmin(service.hours_friday?.end || "12:00")}" placeholder="إلى">
          </div>
        </div>
        <div class="modal-actions">
          <button class="btn btn-primary btn-block" id="mSave">حفظ</button>
          <button class="btn btn-outline btn-block" id="mCancel">إلغاء</button>
        </div>
      </div>
    </div>`;

  document.getElementById("mCancel").addEventListener("click", closeModal);
  document.getElementById("mSave").addEventListener("click", () => saveService(id));
}

async function saveService(id) {
  const work_days = {};
  document.querySelectorAll(".mDay").forEach((cb) => (work_days[cb.dataset.day] = cb.checked));

  const payload = {
    name: document.getElementById("mName").value.trim(),
    requires_booking: document.getElementById("mRequiresBooking").checked,
    work_days,
    hours_normal: { start: document.getElementById("mHoursStart").value, end: document.getElementById("mHoursEnd").value },
    hours_friday: { start: document.getElementById("mFriStart").value, end: document.getElementById("mFriEnd").value },
  };

  if (payload.name.length < 2 || payload.name.length > 120) return alert("اسم المصلحة غير صالح.");
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!timePattern.test(payload.hours_normal.start) || !timePattern.test(payload.hours_normal.end)
    || !timePattern.test(payload.hours_friday.start) || !timePattern.test(payload.hours_friday.end)) {
    return alert("ساعات العمل غير صالحة.");
  }
  if (payload.hours_normal.start >= payload.hours_normal.end
    || payload.hours_friday.start >= payload.hours_friday.end) {
    return alert("يجب أن تكون ساعة البداية قبل ساعة النهاية.");
  }

  const query = id ? supabaseClient.from("services").update(payload).eq("id", id) : supabaseClient.from("services").insert(payload);
  const { error } = await query;
  if (error) return alert("تعذر الحفظ.");

  closeModal();
  await refreshAll();
  renderServicesTab();
}

async function toggleService(id) {
  const s = servicesCache.find((x) => x.id === id);
  await supabaseClient.from("services").update({ is_active: !s.is_active }).eq("id", id);
  await refreshAll();
  renderServicesTab();
}

async function deleteService(id) {
  if (!confirm("متأكد من حذف هذه المصلحة؟ سيتم حذف الأوقات المرتبطة بها.")) return;
  await supabaseClient.from("services").delete().eq("id", id);
  await refreshAll();
  renderServicesTab();
}

// ---------------------------------------------------------
// SLOTS
// ---------------------------------------------------------
async function renderSlotsTab() {
  const serviceId = document.getElementById("slotServiceSelect").value;
  const tbody = document.getElementById("slotsBody");
  if (!serviceId) {
    tbody.innerHTML = `<tr><td colspan="3"><div class="empty-state">اختر مصلحة.</div></td></tr>`;
    return;
  }

  const { data: slots, error } = await supabaseClient.from("slots").select("*").eq("service_id", serviceId).order("slot_time");
  if (error) {
    tbody.innerHTML = `<tr><td colspan="3"><div class="empty-state">تعذر التحميل.</div></td></tr>`;
    return;
  }

  tbody.innerHTML = (slots || [])
    .map(
      (s) => `
    <tr>
      <td>${s.slot_time.slice(0, 5)}</td>
      <td><input type="number" min="1" value="${s.capacity}" data-cap="${s.id}" style="width:70px;padding:6px 8px;border:1px solid var(--border);border-radius:6px"></td>
      <td>
        <div class="row-actions">
          <button class="btn-mini" data-save-cap="${s.id}">حفظ</button>
          <button class="btn-mini" data-del-slot="${s.id}" style="color:var(--danger)">حذف</button>
        </div>
      </td>
    </tr>`
    )
    .join("") || `<tr><td colspan="3"><div class="empty-state">لا توجد أوقات لهذه المصلحة.</div></td></tr>`;

  tbody.querySelectorAll("[data-save-cap]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const id = btn.dataset.saveCap;
      const val = document.querySelector(`[data-cap="${id}"]`).value;
      await supabaseClient.from("slots").update({ capacity: Number(val) }).eq("id", id);
      alert("تم الحفظ.");
    })
  );
  tbody.querySelectorAll("[data-del-slot]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      if (!confirm("حذف هذا الوقت؟")) return;
      await supabaseClient.from("slots").delete().eq("id", btn.dataset.delSlot);
      renderSlotsTab();
    })
  );
}

async function addSlot() {
  const serviceId = document.getElementById("slotServiceSelect").value;
  const time = document.getElementById("newSlotTime").value;
  const capacity = Number(document.getElementById("newSlotCapacity").value);
  if (!serviceId || !time) return alert("يرجى اختيار المصلحة والوقت.");
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) {
    return alert("السعة يجب أن تكون رقماً بين 1 و100.");
  }

  const { error } = await supabaseClient.from("slots").insert({ service_id: serviceId, slot_time: time, capacity });
  if (error) return alert("هذا الوقت موجود بالفعل لهذه المصلحة.");

  document.getElementById("newSlotTime").value = "";
  renderSlotsTab();
}

// ---------------------------------------------------------
// STAFF
// ---------------------------------------------------------
function renderStaffTab() {
  const tbody = document.getElementById("staffBody");
  tbody.innerHTML = staffCache
    .map(
      (s) => `
    <tr>
        <td>${escapeHtmlAdmin(s.full_name)}</td>
      <td>${s.role === "super_admin" ? "سوبر أدمين" : "موظف"}</td>
        <td>${escapeHtmlAdmin(s.services?.name || "—")}</td>
      <td><span class="status-badge ${s.is_active ? "status-attended" : "status-cancelled"}">${s.is_active ? "مفعّل" : "معطّل"}</span></td>
      <td>
        <div class="row-actions">
          <button class="btn-mini" data-edit-staff="${s.id}">تعديل</button>
          <button class="btn-mini" data-toggle-staff="${s.id}">${s.is_active ? "تعطيل" : "تفعيل"}</button>
        </div>
      </td>
    </tr>`
    )
    .join("") || `<tr><td colspan="5"><div class="empty-state">لا يوجد موظفون بعد.</div></td></tr>`;

  tbody.querySelectorAll("[data-edit-staff]").forEach((btn) =>
    btn.addEventListener("click", () => openEditStaffModal(btn.dataset.editStaff))
  );

  tbody.querySelectorAll("[data-toggle-staff]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const s = staffCache.find((x) => x.id === btn.dataset.toggleStaff);
      await supabaseClient.from("staff").update({ is_active: !s.is_active }).eq("id", s.id);
      await refreshAll();
      renderStaffTab();
    })
  );
}

function renderPendingStaffTab() {
  const tbody = document.getElementById("pendingStaffBody");
  const bookingServices = servicesCache.filter((service) => service.requires_booking === true);
  const pendingStaff = staffCache.filter((staff) => staff.role === "staff" && !staff.is_active);

  if (pendingStaff.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state">لا توجد طلبات تفعيل معلّقة.</div></td></tr>`;
    return;
  }

  tbody.innerHTML = pendingStaff.map((staff) => {
    const email = staff.email || staff.user_email || "—";
    const createdAt = staff.created_at && !Number.isNaN(Date.parse(staff.created_at))
      ? new Date(staff.created_at).toLocaleString(document.documentElement.lang === "fr" ? "fr-FR" : "ar-MA")
      : "—";
    const serviceOptions = bookingServices
      .map((service) => `<option value="${escapeAttrAdmin(service.id)}">${escapeHtmlAdmin(service.name)}</option>`)
      .join("");

    return `
      <tr>
        <td>${escapeHtmlAdmin(staff.full_name)}</td>
        <td>${escapeHtmlAdmin(email)}</td>
        <td>${escapeHtmlAdmin(createdAt)}</td>
        <td>
          <select class="pending-service-select" aria-label="المصلحة">
            <option value="">اختر المصلحة</option>
            ${serviceOptions}
          </select>
        </td>
        <td>
          <div class="row-actions">
            <button class="btn-mini" data-approve-pending>تفعيل</button>
            <button class="btn-mini" data-delete-pending style="color:var(--danger)">رفض / حذف</button>
          </div>
        </td>
      </tr>`;
  }).join("");

  tbody.querySelectorAll("tr").forEach((row, index) => {
    const pending = pendingStaff[index];
    row.querySelector("[data-approve-pending]").addEventListener("click", () => {
      approvePendingStaff(pending.id, row.querySelector(".pending-service-select").value);
    });
    row.querySelector("[data-delete-pending]").addEventListener("click", () => {
      deletePendingStaff(pending.id);
    });
  });
}

async function approvePendingStaff(id, serviceId) {
  if (!serviceId || !servicesCache.some((service) => service.id === serviceId && service.requires_booking === true)) {
    return alert(adminLocalized("يرجى اختيار مصلحة تتطلب الحجز.", "Veuillez choisir un service qui nécessite une réservation."));
  }

  const { data, error } = await supabaseClient
    .from("staff")
    .update({ is_active: true, service_id: serviceId })
    .eq("id", id)
    .select("id");

  if (error || !data?.length) {
    console.error("Could not approve staff signup:", error || "No staff row was updated.");
    return alert(adminLocalized(
      error
        ? "تعذر تفعيل الحساب. حاول مرة أخرى."
        : "لم يتم العثور على الحساب أو لا تملك صلاحية تفعيله.",
      error
        ? "Impossible d'activer le compte. Veuillez réessayer."
        : "Compte introuvable ou vous n’avez pas l’autorisation de l’activer.",
    ));
  }

  await refreshAll();
  renderPendingStaffTab();
}

async function deletePendingStaff(id) {
  const confirmed = confirm(adminLocalized(
    "هل تريد رفض هذا الطلب وحذف ملف الموظف؟",
    "Refuser cette demande et supprimer le profil de l'agent ?",
  ));
  if (!confirmed) return;

  const { data: deleted, error } = await supabaseClient.rpc("reject_pending_staff_signup", {
    p_staff_id: id,
  });
  if (error || !deleted) {
    console.error("Could not delete pending staff signup:", error || "Request is no longer pending.");
    return alert(adminLocalized("تعذر حذف الطلب. حاول مرة أخرى.", "Impossible de supprimer la demande. Veuillez réessayer."));
  }

  await refreshAll();
  renderPendingStaffTab();
}

function adminLocalized(arabic, french) {
  return document.documentElement.lang === "fr" ? french : arabic;
}

function openStaffModal() {
  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" id="modalBackdrop">
      <div class="modal">
        <h2>تسجيل موظف يدويًا</h2>
        <div class="alert alert-warning" style="margin-bottom:16px">
          أنشئ حساب Auth للإدارة قبل إدخال الموظف هنا، ثم فعّله واربطه بمصلحة.
        </div>
        <div class="field"><label>User UID (اختياري، فقط للإدخال اليدوي)</label><input id="sUid" placeholder="00000000-0000-0000-0000-000000000000"></div>
        <div class="field"><label>الاسم الكامل</label><input id="sName"></div>
        <div class="field"><label>الدور</label>
          <select id="sRole">
            <option value="staff">موظف</option>
            <option value="super_admin">سوبر أدمين</option>
          </select>
        </div>
        <div class="field"><label>المصلحة (بالنسبة للموظف العادي)</label>
          <select id="sService">
            <option value="">—</option>
            ${servicesCache.map((s) => `<option value="${s.id}">${escapeHtmlAdmin(s.name)}</option>`).join("")}
          </select>
        </div>
        <div class="modal-actions">
          <button class="btn btn-primary btn-block" id="sSave">حفظ</button>
          <button class="btn btn-outline btn-block" id="sCancel">إلغاء</button>
        </div>
      </div>
    </div>`;

  document.getElementById("sCancel").addEventListener("click", closeModal);
  document.getElementById("sSave").addEventListener("click", saveStaff);
}

function openEditStaffModal(id) {
  const s = staffCache.find((x) => x.id === id);
  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" id="modalBackdrop">
      <div class="modal">
        <h2>تعديل موظف</h2>
        <div class="field"><label>الاسم الكامل</label><input id="eName" value="${escapeAttrAdmin(s.full_name)}"></div>
        <div class="field"><label>الدور</label>
          <select id="eRole">
            <option value="staff" ${s.role === "staff" ? "selected" : ""}>موظف</option>
            <option value="super_admin" ${s.role === "super_admin" ? "selected" : ""}>سوبر أدمين</option>
          </select>
        </div>
        <div class="field"><label>المصلحة</label>
          <select id="eService">
            <option value="">—</option>
            ${servicesCache.map((sv) => `<option value="${sv.id}" ${s.service_id === sv.id ? "selected" : ""}>${escapeHtmlAdmin(sv.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label><input type="checkbox" id="eActive" ${s.is_active ? "checked" : ""}> الحساب مفعّل</label>
        </div>
        <div class="modal-actions">
          <button class="btn btn-primary btn-block" id="eSave">حفظ</button>
          <button class="btn btn-outline btn-block" id="eCancel">إلغاء</button>
        </div>
      </div>
    </div>`;

  document.getElementById("eCancel").addEventListener("click", closeModal);
  document.getElementById("eSave").addEventListener("click", async () => {
    const fullName = document.getElementById("eName").value.trim();
    const role = document.getElementById("eRole").value;
    const serviceId = document.getElementById("eService").value || null;
    if (fullName.length < 2 || fullName.length > 120) return alert("الاسم الكامل غير صالح.");
    if (!["staff", "super_admin"].includes(role)) return alert("الدور غير صالح.");
    if (role === "staff" && !serviceId) return alert("يجب ربط الموظف بمصلحة.");
    if (role === "super_admin" && serviceId) return alert("السوبر أدمين لا يرتبط بمصلحة.");
    const { error } = await supabaseClient.from("staff").update({
      full_name: fullName,
      role,
      service_id: role === "staff" ? serviceId : null,
      is_active: document.getElementById("eActive").checked,
    }).eq("id", id);

    if (error) return alert("تعذر الحفظ.");
    closeModal();
    await refreshAll();
    renderStaffTab();
  });
}

async function saveStaff() {
  const id = document.getElementById("sUid").value.trim();
  const full_name = document.getElementById("sName").value.trim();
  const role = document.getElementById("sRole").value;
  const service_id = document.getElementById("sService").value || null;

  if (!id || !full_name) return alert("يرجى ملء الحقول المطلوبة.");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return alert("معرّف المستخدم غير صالح.");
  }
  if (full_name.length < 2 || full_name.length > 120) return alert("الاسم الكامل غير صالح.");
  if (!["staff", "super_admin"].includes(role)) return alert("الدور غير صالح.");
  if (role === "staff" && !service_id) return alert("يجب ربط الموظف بمصلحة.");
  if (role === "super_admin" && service_id) return alert("السوبر أدمين لا يرتبط بمصلحة.");

  const { error } = await supabaseClient.from("staff").insert({
    id,
    full_name,
    role,
    service_id: role === "staff" ? service_id : null,
  });
  if (error) return alert("تعذر الحفظ. تأكد من أن الـ UID صحيح وغير مستعمل من قبل.");

  closeModal();
  await refreshAll();
  renderStaffTab();
}

function closeModal() {
  document.getElementById("modalRoot").innerHTML = "";
}

function escapeHtmlAdmin(value) {
  const div = document.createElement("div");
  div.textContent = String(value ?? "");
  return div.innerHTML;
}

function escapeAttrAdmin(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}