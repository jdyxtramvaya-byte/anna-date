# Сохранение ответа на приглашение

Сайт отправляет выбранные дату, время, место и настроение в Cloudflare Worker.
Worker добавляет запись в `answer.txt` в корне этого репозитория.

## Развёртывание

1. Войди в Cloudflare: https://dash.cloudflare.com/
2. Открой **Workers & Pages** → **Create** → **Worker**.
3. Создай Worker с именем, например, `anna-date-response`.
4. Открой **Edit code**, замени содержимое на код из `worker.js` этого репозитория и нажми **Deploy**.
5. В настройках Worker открой **Settings** → **Variables and Secrets**.
6. Добавь секрет:
   - Name: `GITHUB_TOKEN`
   - Value: GitHub Personal Access Token с доступом **Contents: Read and write** только к репозиторию `jdyxtramvaya-byte/anna-date`.
7. Добавь обычную переменную:
   - Name: `ALLOWED_ORIGIN`
   - Value: `https://jdyxtramvaya-byte.github.io`
8. Сохрани изменения и скопируй URL Worker вида `https://anna-date-response.<твой-аккаунт>.workers.dev`.

## Завершение подключения

Передай URL Worker, чтобы его можно было вписать в `index.html` вместо `WORKER_URL_TO_SET`.

## Важно

- Не вставляй GitHub Token в HTML или JavaScript сайта.
- `answer.txt` находится в публичном репозитории и доступен всем.
- CORS ограничивает браузерные запросы доменом GitHub Pages, но сам по себе не защищает endpoint от прямых запросов. Для публичного использования стоит дополнительно включить Cloudflare rate limiting и/или Turnstile.
