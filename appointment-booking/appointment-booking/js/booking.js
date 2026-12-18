// =========================================================
// booking.js — استمارة حجز الموعد
// =========================================================

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let services = [];
let currentService = null;
let currentSlots = [];
let selectedTime = null;

const els = {};

document.addEventListener("DOMContentLoaded", async () => {
  els.serviceSelect = document.getElementById("serviceSelect");
  els.dateInput = document.getElementById("dateInput");
  els.dateHint = document.getElementById("dateHint");
  els.slotsWrap = document.getElementById("slotsWrap");
  els.slotsGrid = document.getElementById("slotsGrid");
  els.fullName = document.getElementById("fullName");
  els.cin = document.getElementById("cin");
  els.submitBtn = document.getElementById("submitBtn");
  els.formError = document.getElementById("formError");

  const today = new Date();
  els.dateInput.min = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  await loadServicesIntoSelect();

  const preselect = new URLSearchParams(location.search).get("service");
  if (preselect) {
    els.serviceSelect.value = preselect;
    onServiceChange();
  }

  els.serviceSelect.addEventListener("change", onServiceChange);
  els.dateInput.addEventListener("change", onDateChange);
  els.submitBtn.addEventListener("click", submitBooking);
});

async function loadServicesIntoSelect() {
  const { data, error } = await supabaseClient
    .from("services")
    .select("*")
    .eq("is_active", true)
    .eq("requires_booking", true)
    .order("name");

  if (error) {
    console.error(error);
    els.serviceSelect.innerHTML = `<option value="">تعذر تحميل المصالح، حاول مرة أخرى.</option>`;
    return;
  }
  services = data || [];
  els.serviceSelect.innerHTML =
    `<option value="">اختر المصلحة...</option>` +
    services.map((s) => `<option value="${escapeHtmlBooking(s.id)}">${escapeHtmlBooking(s.name)}</option>`).join("");
}

function onServiceChange() {
  currentService = services.find((s) => s.id === els.serviceSelect.value) || null;
  els.slotsWrap.style.display = "none";
  selectedTime = null;
  if (currentService && els.dateInput.value) {
    onDateChange();
  }
}

function onDateChange() {
  els.dateHint.textContent = "";
  els.slotsWrap.style.display = "none";
  selectedTime = null;

  if (!currentService || !els.dateInput.value) return;

  const date = new Date(els.dateInput.value + "T00:00:00");
  const dayKey = DAY_KEYS[date.getDay()];
  const isOpenDay = !!currentService.work_days?.[dayKey];

  if (!isOpenDay) {
    els.dateHint.textContent =
      "هذا اليوم عطلة أو غير متاح لهذه المصلحة. يرجى اختيار يوم آخر.";
    return;
  }

  loadSlotsForDate();
}

async function loadSlotsForDate() {
  const dateStr = els.dateInput.value;
  const serviceId = currentService?.id;

  if (!isValidIsoDate(dateStr)) {
    showSlotsError("INVALID_DATE");
    return;
  }
  if (!UUID_PATTERN.test(String(serviceId || ""))) {
    showSlotsError("SERVICE_NOT_AVAILABLE");
    return;
  }

  els.slotsGrid.innerHTML = `<p style="grid-column:1/-1;color:var(--muted)">جاري التحقق من الأوقات المتاحة...</p>`;
  els.slotsWrap.style.display = "block";
  let slots;
  try {
    const result = await supabaseClient.rpc("get_available_slots", {
      p_service_id: serviceId,
      p_date: dateStr,
    });
    slots = result.data;
    if (result.error) {
      showSlotsError(result.error);
      return;
    }
  } catch (error) {
    showSlotsError(error);
    return;
  }

  currentSlots = (slots || []).map((s) => ({
    time: s.slot_time.slice(0, 5),
    capacity: s.capacity,
    taken: s.taken,
    available: s.available,
  }));

  renderSlots();
}

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function showSlotsError(error) {
  const errorInfo = typeof error === "string" ? { message: error } : error || {};
  const message = errorInfo.message || "";
  const details = errorInfo.details || "";
  const hint = errorInfo.hint || "";
  const errorCode = errorInfo.code || "";
  const combined = `${message} ${details} ${hint} ${errorCode}`.toUpperCase();
  const isFrench = document.documentElement.lang === "fr";
  const messages = isFrench
    ? {
        closed: "Ce jour est fermé pour ce service. Veuillez choisir une autre date.",
        invalidDate: "La date est invalide ou déjà passée. Veuillez choisir une autre date.",
        unavailable: "Ce service n’est pas disponible pour la réservation. Veuillez en choisir un autre.",
        rpcMissing: "Impossible de charger les créneaux : la fonction Supabase est introuvable. Vérifiez le schéma et actualisez le cache PostgREST.",
        network: "Impossible de contacter Supabase. Vérifiez votre connexion Internet puis réessayez.",
        unknown: "Une erreur est survenue lors du chargement des créneaux. Veuillez réessayer.",
      }
    : {
        closed: "هذا اليوم مغلق لهذه المصلحة. يرجى اختيار يوم آخر.",
        invalidDate: "التاريخ غير صالح أو مضى. يرجى اختيار تاريخ آخر.",
        unavailable: "هذه المصلحة غير متاحة للحجز. يرجى اختيار مصلحة أخرى.",
        rpcMissing: "تعذر تحميل الأوقات: دالة Supabase غير موجودة. تحقق من بنية قاعدة البيانات وحدّث ذاكرة PostgREST.",
        network: "تعذر الاتصال بـ Supabase. تحقق من اتصال الإنترنت ثم حاول مرة أخرى.",
        unknown: "حدث خطأ أثناء تحميل الأوقات. يرجى المحاولة مرة أخرى.",
      };

  console.error("Erreur get_available_slots:", {
    message: errorInfo.message || null,
    code: errorInfo.code || null,
    details: errorInfo.details || null,
    hint: errorInfo.hint || null,
  });

  let messageKey = "unknown";
  if (combined.includes("CLOSED_DAY")) {
    messageKey = "closed";
  } else if (combined.includes("INVALID_DATE") || combined.includes("INVALID_REQUEST")) {
    messageKey = "invalidDate";
  } else if (combined.includes("SERVICE_NOT_AVAILABLE")) {
    messageKey = "unavailable";
  } else if (
    combined.includes("PGRST202")
    || combined.includes("PGRST204")
    || combined.includes("SCHEMA CACHE")
    || errorInfo.status === 404
  ) {
    messageKey = "rpcMissing";
  } else if (
    errorInfo.name === "TypeError"
    || /NETWORK|FETCH|LOAD FAILED|OFFLINE/i.test(combined)
  ) {
    messageKey = "network";
  }

  currentSlots = [];
  selectedTime = null;
  els.slotsWrap.style.display = "block";
  els.slotsGrid.innerHTML = `<p style="grid-column:1/-1;color:var(--danger)">${messages[messageKey]}</p>`;
}

function renderSlots() {
  if (currentSlots.length === 0) {
    els.slotsGrid.innerHTML = `<p style="grid-column:1/-1;color:var(--muted)">لا توجد أوقات معرّفة لهذه المصلحة.</p>`;
    return;
  }

  els.slotsGrid.innerHTML = currentSlots
    .map((s) => {
      const full = s.taken >= s.capacity;
      return `<button type="button" class="slot-btn" data-time="${s.time}" ${full ? "disabled" : ""}>${s.time}</button>`;
    })
    .join("");

  els.slotsGrid.querySelectorAll(".slot-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      els.slotsGrid.querySelectorAll(".slot-btn").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      selectedTime = btn.dataset.time;
    });
  });
}

async function submitBooking() {
  els.formError.textContent = "";

  const fullName = els.fullName.value.trim();
  const cin = els.cin.value.trim();

  if (!currentService) return showError("يرجى اختيار المصلحة.");
  if (!fullName) return showError("يرجى إدخال الاسم الكامل.");
  if (!cin) return showError("يرجى إدخال رقم البطاقة الوطنية.");
  if (!els.dateInput.value) return showError("يرجى اختيار اليوم.");
  if (!selectedTime) return showError("يرجى اختيار الوقت المتاح.");
  if (fullName.length < 2 || fullName.length > 120) return showError("الاسم الكامل غير صالح.");
  if (!/^[A-Za-z0-9-]{4,20}$/.test(cin)) return showError("رقم البطاقة الوطنية غير صالح.");

  els.submitBtn.disabled = true;
  els.submitBtn.textContent = "جاري الحجز...";

  // كل الفحص + الإدراج كيوقعو ف قاعدة البيانات بمعاملة واحدة آمنة
  // (race-condition-safe) عبر دالة book_appointment، حيت جوج مواطنين
  // يقدرو يضغطو "احجز" فنفس اللحظة بالضبط.
  let ticket;
  let error;
  try {
    ({ data: ticket, error } = await supabaseClient.rpc("book_appointment", {
      p_service_id: currentService.id,
      p_full_name: fullName,
      p_cin: cin,
      p_date: els.dateInput.value,
      p_time: selectedTime,
    }));
  } catch (requestError) {
    console.error(requestError);
    showError("تعذر إتمام الحجز. حاول مرة أخرى.");
    return;
  } finally {
    els.submitBtn.disabled = false;
    els.submitBtn.textContent = "احجز موعدًا";
  }

  if (error) {
    if (error.message?.includes("SLOT_FULL")) {
      showError("عذرًا، هذا الوقت امتلأ للتو. يرجى اختيار وقت آخر.");
      loadSlotsForDate();
    } else {
      showError("تعذر إتمام الحجز. حاول مرة أخرى.");
      console.error("Erreur book_appointment:", error.message, error.code, error.details, error.hint);
    }
    return;
  }

  if (!ticket?.ticket_number || !ticket?.ticket_secret) {
    showError("تعذر إنشاء التذكرة.");
    return;
  }

  // Le hash (#) n'est pas perdu lors des redirections « clean URLs »
  // et n'est jamais envoyé au serveur (le secret reste hors des logs).
  const params = new URLSearchParams({
    ticket: ticket.ticket_number,
    secret: ticket.ticket_secret,
  });
  location.href = `ticket.html#${params.toString()}`;
}

function showError(msg) {
  els.formError.textContent = msg;
}

function escapeHtmlBooking(value) {
  const div = document.createElement("div");
  div.textContent = String(value ?? "");
  return div.innerHTML;
}