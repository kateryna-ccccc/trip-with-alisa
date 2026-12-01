// Налаштування підключення до Supabase.
// Обидва значення є в Supabase: Project Settings → API.
// anon-ключ публічний за задумом: доступ до даних обмежують правила (RLS) у supabase/setup.sql,
// тому його нормально тримати в репозиторії.
window.APP_CONFIG = {
  SUPABASE_URL: "https://YOUR-PROJECT.supabase.co",
  SUPABASE_ANON_KEY: "YOUR-ANON-KEY",
  TITLE: "Англія з Алісою",
};
