# Карта проекта PomidorQA

## Основные файлы

- `CODEX.md` — обязательные правила написания и ревью автотестов.
- `playwright.config.ts` — проекты `unit`, `api`, `e2e`, base URL и артефакты.
- `eslint.config.mjs` — обязательные Playwright ESLint-правила.
- `package.json` — команды тестов и линтера.
- `.zcode/` — скилл `ai-avtomatizator` (`SKILL.md`, этот файл) и скрипт
  `hooks/pre-push-check.mjs` — гейт перед пушем (линт + быстрые тесты).
- `.githooks/pre-push` — тот же гейт на уровне git, работает из любого
  инструмента. Активация на новом клоне:
  `git config core.hooksPath .githooks`

## Тестовые слои

- `tests/unit/` — тесты чистых функций без браузерного контекста (`src/pyramid/slots.ts`).
- `tests/api/` — тесты HTTP API на локальном мок-сервере (`src/pyramid/mock-booking-api.ts`).
- `tests/e2e/` — браузерные пользовательские сценарии против стенда `https://aiqa.su`.
- `tests/helpers/` — тестовые данные, API-регистрация, вход, очистка
  и повторяющиеся сценарии (`arrange`, `booking`).
- `tests/pages/` — Page Object'ы, локаторы и действия на экранах.

## Существующие строительные блоки

### Helpers

`tests/helpers/user.ts`:

- `TestUser`;
- `RegisteredParticipant`;
- `makeUser(role, runId)`;
- `registerUserViaApi(request, user)`;
- `deleteCurrentTestUser(request)`;
- `cleanupUsersViaApi(contexts)`;
- `ROUTES` — адреса страниц (`catalog`, `profile`, `slots`, `bookings`, `login`, `register`).

`tests/helpers/dates.ts`:

- `tomorrowDate()`;
- `yesterdayDate()`.

`tests/helpers/arrange.ts`:

- `createHostWithSkillAndSlot(browser, contexts, { role, skillTag, skillType?, slotTime, slotDate? })` —
  регистрирует хоста через API, добавляет навык и свободный слот через UI,
  дожидается их появления; возвращает `{ host, hostId, hostPage, hostProfile,
  hostSlots, hostCatalog, hostBookings }`.

`tests/helpers/booking.ts` — сценарий брони, который раньше был скопирован в шести спеках:

- `findHostPage(page, skillTag, hostName)` — каталог, поиск по навыку,
  карточка хоста; возвращает `PersonPage`;
- `bookSlot(person, slotTime)` — выбор слота и подтверждение брони;
- `bookHostSlot(page, skillTag, hostName, slotTime)` — обе операции подряд.
  Внутри только действия и `waitFor` готовности, проверки — в тесте.

Используй их вместо локальных копий. Добавляй новый helper сюда только для
ответственности пользователя; остальные домены размещай в отдельных
тематических helper-файлах.

### Page Object

`tests/pages/login-page.ts`:

- `LoginPage.open()`;
- `LoginPage.login(email, password)`;
- `LoginPage.errorMessage()`.

`tests/pages/profile-page.ts`:

- `ProfilePage.open()`, `saveProfile()` (ждёт POST);
- заполнение полей: `changeNameAndSave`, `changeTimezoneAndSave`,
  `addTelegramAndSave`, `addBioAndSave`, `fillNameTelegramBioAndSave`;
- навыки: `addSkill`, `addCanHelpSkill`, `addWantToLearnSkill`, `clickAddSkill`,
  `deleteSkill`, `skillChip(tag)`, `canHelpSkills`, `skillChips`;
- поля формы: `profileNameInput`, `profileTelegramInput`, `profileTimezoneSelect`,
  `profileBioInput`, `profileSaveButton`.

Один экран — один файл. Для нового экрана создавай отдельный `<feature>-page.ts`.

`tests/pages/slots-page.ts` — «Мои слоты»:

- `SlotsPage.open()`, `addSlot(date, time)`, `slotCard(time)`,
  `deleteSlot(time)`, `deleteButton(time)`, `cards`.

`tests/pages/catalog-page.ts` — каталог участников:

- `CatalogPage.open()`, `findPersonBySkill(tag)`, `personCard(name)`,
  `openPersonCard(name)`, `personCards`, `emptyState`.

`tests/pages/person-page.ts` — страница участника:

- `PersonPage.open(id)`, `nameHeading`, `bio`, `telegram`, `slotsTimezone`,
  `canHelpSkill(tag)`, `wantToLearnSkill(tag)`;
- `bookingDialog` — вложенный `BookingDialog`.

`tests/pages/booking-dialog.ts` — выбор слота и окно подтверждения:

- календарь: `dayChip()`, `timeChip()`, `timeChipAt(time)`, `calendarDays`;
- действия: `selectFirstSlot()`, `selectSlotAt(time)`, `confirm()`, `cancel()`;
- состояния окна: `confirmDialog`, `success`, `error`.

`tests/pages/bookings-page.ts` — «Мои встречи»:

- `BookingsPage.open()`;
- ближайшие: `card(name)`, `firstCardName()`, `cancelFirstMeeting()`,
  `cancelMeetingWith(name)`, `upcomingCards`;
- прошедшие: `pastCard(name)`, `pastCardName()`, `pastCardStatus()`, `pastCards`;
- `tooLateCancelWarning()`.

## Как готовить данные

- Пользователь: `makeUser(role, Date.now())` + `registerUserViaApi`. Через UI
  регистрируйся только если тест проверяет саму регистрацию.
- Хост с навыком и свободным слотом: `createHostWithSkillAndSlot`.
- Бронь гостя: `bookHostSlot` (или `findHostPage` + `bookSlot`),
  если сама бронь — не предмет теста.
- Cleanup: `test.afterEach` → `cleanupUsersViaApi(contexts)` либо `finally`
  внутри теста; каждый context попадает в массив сразу после создания.
- Тег навыка и видимые данные уникальны на прогон: `Playwright-${Date.now()}`.
  Стенд общий, чужие прогоны идут параллельно.

## Команды

```bash
npm run test:unit
npm run test:api
npm run test:e2e
npm run lint
```

Для быстрого цикла запускай конкретный spec с соответствующим `--project`,
затем полный `npm run lint`.

## Грабли (проверено на живом стенде)

- Клик по карточке сразу после поиска может «уйти в перерисовку» — перед
  `openPersonCard` дождись карточки: `expect(personCard(...)).toBeVisible()`
  в тесте, `waitFor` — внутри `findHostPage`.
- `POST /pomidorqa/profile` отвечает 303 — `saveProfile` ловит это (method + URL).
- Блок «Могу помочь с» не рендерится при нуле навыков — тест «пустой навык»
  ждёт `not.toBeVisible()`.
- `PersonPage.bio` / `PersonPage.telegram` не рендерятся, пока поля не заполнены.
- У полей форм и фильтра каталога есть настоящие label — используй `getByLabel`,
  а не `#id`.

## Важная оговорка

Некоторые учебные или старые spec-файлы содержат локаторы, helpers и assertions
внутри action steps. Они полезны для понимания сценария, но не являются
эталоном структуры. При конфликте всегда применяй актуальный `CODEX.md`.
