# Практика 8 — Веб-интерфейс классификатора GitHub Issues

Веб-приложение поверх API-сценария n8n ([`../workflows/practice_8_classify_api.json`](../workflows/practice_8_classify_api.json)). Позволяет отправить заголовок и описание GitHub Issue на классификацию, увидеть тип (`bug`, `task`, `feature`, `unknown`), уверенность модели в процентах и просмотреть историю проверок с модальным окном деталей.

## Стек и UI-библиотека

- React 18 + Vite + TypeScript
- Библиотека компонентов: **Ant Design (`antd` v5)**
- Единая тема оформления вынесена в [`src/theme.ts`](src/theme.ts) (`colorPrimary: '#1677ff'`, `borderRadius: 10`, `fontFamily`, отступы) и подключена через `ConfigProvider` в [`src/main.tsx`](src/main.tsx)
- Тесты: Vitest, React Testing Library, `@testing-library/user-event`, `jsdom`

## Макет

Интерактивный автономный HTML-макет без сборщика находится в [`docs/mockup.html`](docs/mockup.html). В верхней панели макета есть переключатель состояний: «Исходный / пусто», «Ввод данных», «Загрузка», «Успех», «Ошибка».

## Настройка окружения (`.env`)

Реальные адреса и секреты не хранятся в репозитории. Скопируйте шаблон `.env.example` в `.env`:

```bash
cp .env.example .env
```

Переменные окружения:

| Переменная | Назначение | Значение по умолчанию |
| --- | --- | --- |
| `VITE_API_URL` | URL, на который фронтенд отправляет `POST`-запрос | `/api/classify` |
| `VITE_N8N_ORIGIN` | Базовый URL вашего инстанса n8n (используется прокси Vite) | `https://example-n8n.local` |
| `VITE_N8N_WEBHOOK_PATH` | Путь webhook-триггера в n8n | `/webhook/practice-8-classify` |

Dev-сервер Vite читает `.env` через `loadEnv(mode, process.cwd(), '')` и проксирует `/api/classify` на `VITE_N8N_ORIGIN + VITE_N8N_WEBHOOK_PATH`, что позволяет избежать проблем с CORS при локальной разработке.

## Установка, запуск и тесты

Через `Makefile`:

```bash
make install   # npm install
make dev       # запуск dev-сервера Vite
make build     # проверка типов TypeScript и production-сборка
make test      # запуск тестов Vitest
```

Или напрямую через `npm`:

```bash
npm install
npm run dev
npm test
npm run build
```

## Пользовательский сценарий

1. Пользователь заполняет обязательный «Заголовок Issue» (после `trim` от 3 до 120 символов) и необязательное «Описание Issue» (до 2000 символов).
2. При невалидной форме выводятся сообщения валидации на русском языке, а `fetch` не вызывается.
3. При отправке включается состояние загрузки (`Alert` + `Spin`), кнопка «Классифицировать» блокируется, а синхронный `inFlightRef` предотвращает повторный запрос при двойном клике или повторном `Enter`.
4. При успехе отображается `Alert` успеха, карточка последнего результата с `Tag` и `Progress` (уверенность в %) и новая запись в списке истории. Для типа `unknown` добавляется пояснение «Будет назначен лейбл needs-triage без комментария».
5. При ошибке (например, HTTP 502) выводится `Alert` с текстом ошибки и кнопкой «Повторить попытку»; введённые значения формы сохраняются.
6. Клик по элементу истории или кнопке «Подробнее» открывает модальное окно `Modal` с полным описанием, типом, уверенностью и временем классификации. Модалка закрывается кнопкой «Закрыть», крестиком и клавишей `Escape`.

## Настройка API-сценария в n8n

Импортируйте [`../workflows/practice_8_classify_api.json`](../workflows/practice_8_classify_api.json) в n8n v2.x и в ноде **Call sub_classifier** замените placeholder `REPLACE_WITH_SUB_CLASSIFIER_WORKFLOW_ID` на ID вашего опубликованного sub-workflow классификатора (из Практики 7.2), затем активируйте сценарий.

## Использование AI

- **Инструмент:** AI-ассистент разработки Antigravity (Gemini).
- **Что сгенерировал AI:**
  - n8n workflow [`../workflows/practice_8_classify_api.json`](../workflows/practice_8_classify_api.json) (валидация запроса, ветвление, вызов sub-workflow с `continueErrorOutput`, ответы 200/400/502);
  - автономный макет [`docs/mockup.html`](docs/mockup.html) с переключателем состояний;
  - каркас фронтенд-проекта на React + Vite + TypeScript + Ant Design, единую тему [`src/theme.ts`](src/theme.ts), API-клиент [`src/api/classify.ts`](src/api/classify.ts), прокси в [`vite.config.ts`](vite.config.ts), UI-компоненты и стили доступности/адаптивности;
  - набор модульных и интеграционных тестов в [`src/App.test.tsx`](src/App.test.tsx) и полифилы окружения в [`src/test/setup.ts`](src/test/setup.ts);
  - `Makefile`, `.env.example`, `.gitignore` и данный `README.md`.
- **Правки разработчика (заполнить после проверки):**
  - [ ] Проверить и привязать реальный `workflowId` sub-workflow в n8n;
  - [ ] Указать собственный `VITE_N8N_ORIGIN` в локальном `.env` и проверить сквозной запрос к живому webhook;
  - [ ] Зафиксировать ручные корректировки вёрстки, текстов или логики (если вносились).
