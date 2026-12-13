# ForestDefender

Основа окремої браузерної гри. Ігрової механіки поки немає.
Без Unity, залежностей npm і серверної бази даних.

## Локальний запуск

Потрібні Node.js та Python 3.

```sh
npm run dev
```

Відкрити http://127.0.0.1:5173. Перевірка JavaScript: `npm run check`.

## Дані

- `public/data/game.json`: спільні рівні й конфігурація, версіонуються в GitHub і читаються застосунком через fetch.
- `public/src/storage.js`: функції читання й запису прогресу в localStorage.
- Збереження локальне для браузера та адреси сайту. Очищення даних браузера видаляє прогрес; синхронізації між пристроями поки немає.
- GitHub Pages роздає статичні файли. Запис у репозиторій потребує окремої авторизації через GitHub API. Не вбудовувати секретний токен у публічну гру. Таблиця рекордів або спільні збереження потребуватимуть окремого рішення.

## GitHub та автодеплой

Репозиторій: https://github.com/DmytroKuznyetsov/ForestDefender

Адреса GitHub Pages: https://dmytrokuznyetsov.github.io/ForestDefender/

GitHub Pages налаштовано на GitHub Actions. Workflow `.github/workflows/deploy.yml` перевіряє JavaScript і публікує `public/` після push у `main` або ручного запуску. Статус публікації доступний у вкладці Actions репозиторію.

```sh
git push origin main
```

## Проєкт у Codex

Створити локальний проєкт ForestDefender і вибрати цю папку як джерело. Інструкції для подальшої роботи містяться в AGENTS.md.
