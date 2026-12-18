// =========================================================
// تهيئة الربط مع Supabase
// =========================================================

// تم إزالة /rest/v1/ من نهاية الرابط
const SUPABASE_URL = "https://zlhomogmceoxhwtunxrd.supabase.co"; 
const SUPABASE_ANON_KEY = "sb_publishable_c3D5RqPITKglcf8Qsx8_jQ_VivLCL5D";


const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
