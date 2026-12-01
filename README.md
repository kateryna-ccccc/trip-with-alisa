
Звичайний статичний сайт (HTML + CSS + JS), без збірки. Дані й фото зберігаються в [Supabase](https://supabase.com), а сам сайт розміщено на GitHub Pages.

## Що де лежить

| Файл | Що в ньому |
|---|---|
| `index.html` | розмітка сторінки |
| `style.css` | кольори, шрифти, вигляд полароїдів |
| `app.js` | логіка: вхід, список, фото, бігунець |
| `config.js` | адреса й ключ Supabase |
| `supabase/setup.sql` | таблиці, доступи й сховище фото (запускається один раз) |

## Налаштування (один раз)

1. **Supabase.** Створи проєкт, далі SQL Editor → New query. Встав туди `supabase/setup.sql`, **заміни дві пошти** на . і натисни Run.
2. **Ключі.** Project Settings → API. Скопіюй `Project URL` і `anon public` key у `config.js`.
3. **GitHub Pages.** У репозиторії: Settings → Pages → Source: *Deploy from a branch* → `main` / root. За хвилину сайт буде за адресою `https://<логін>.github.io/<репо>/`.
4. **Адреса для входу.** У Supabase: Authentication → URL Configuration. В *Site URL* і *Redirect URLs* встав адресу сайту з кроку 3.
5. Відкрий сайт, введи пошту й відкрий посилання з листа.

## Як працює доступ

Увійти через пошту може будь-хто, але бачити й змінювати дані можуть тільки пошти з таблиці `allowed_users`. Це перевіряє сама база (Row Level Security), а не код на сторінці. Фото лежать у приватному bucket і відкриваються лише через тимчасові посилання.

Щоб додати людину, впиши її пошту в `allowed_users` (Table Editor).

## Як щось змінити

- Колір бігунця й фон: змінні на початку `style.css`.
- Назва сторінки: `TITLE` у `config.js`.
- Перевірити локально: `python3 -m http.server`, потім відкрий `http://localhost:8000`. Додай цю адресу в Redirect URLs у Supabase, щоб працював вхід.
