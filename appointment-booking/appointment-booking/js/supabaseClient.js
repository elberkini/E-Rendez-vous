// =========================================================
// تهيئة الربط مع Supabase
// =========================================================

// تم إزالة /rest/v1/ من نهاية الرابط
const SUPABASE_URL = "https://bvzsrcrlkbeuydydcrla.supabase.co"; 
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ2enNyY3Jsa2JldXlkeWRjcmxhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY4ODA1MTgsImV4cCI6MjEwMjQ1NjUxOH0.s6G3Q0cLGWgsmu5y1IJmDTPz3CG-zymenrt9zJ5S6pE";


const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
