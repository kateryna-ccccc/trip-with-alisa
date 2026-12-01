// Налаштування підключення до Supabase.
// Обидва значення є в Supabase: Project Settings → API.
// anon-ключ публічний за задумом: доступ до даних обмежують правила (RLS) у supabase/setup.sql,
// тому його нормально тримати в репозиторії.
window.APP_CONFIG = {
  SUPABASE_URL: "https://flbcbvdeuifaahpmfbkl.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_vKJgOmL_FnZPtmLIPWXovw_RxVG3N8T",
  TITLE: "Англія з Алісою",
};
