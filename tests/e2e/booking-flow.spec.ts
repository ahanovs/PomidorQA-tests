import {
  expect,
  test,
  type BrowserContext,
} from "@playwright/test";
import {
  cleanupUsersViaApi,
  makeUser,
  registerUserViaApi,
} from "../helpers/user";
import { createHostWithSkillAndSlot } from "../helpers/arrange";
import { findHostPage } from "../helpers/booking";
import { BookingsPage } from "../pages/bookings-page";

test.describe("Бронирование: гонка за слот", () => {
  const contexts: BrowserContext[] = [];

  test.afterEach(async () => {
    await cleanupUsersViaApi(contexts);
    contexts.length = 0;
  });

  test("первый гость бронирует слот, а второй получает ошибку", async ({
    browser,
  }) => {
    test.setTimeout(60_000);

    const runId = Date.now();
    const skillTag = `Playwright-booking-${runId}`;
    const guest = makeUser("guest", runId);
    const guest2 = makeUser("guest2", runId);

    const guestContext = await browser.newContext();
    contexts.push(guestContext);

    const guest2Context = await browser.newContext();
    contexts.push(guest2Context);

    const guestPage = await guestContext.newPage();
    const guest2Page = await guest2Context.newPage();

    const host = await test.step("Хост: готовим профиль с навыком и свободным слотом на завтра", () =>
      createHostWithSkillAndSlot(browser, contexts, {
        role: "host",
        skillTag,
        slotTime: "12:00",
      }),
    );

    await test.step("Гость: регистрируется через API", async () => {
      await registerUserViaApi(guestContext.request, guest);
    });

    const guestPerson = await test.step(
      "Гость: находит хоста по навыку и открывает его страницу",
      () => findHostPage(guestPage, skillTag, host.host.name),
    );
    const guestDialog = guestPerson.bookingDialog;

    await test.step("Гость: видит имя хоста", async () => {
      await expect(guestPerson.nameHeading).toHaveText(host.host.name);
    });

    await test.step("Гость: выбирает свободный слот", async () => {
      await guestDialog.selectFirstSlot();
    });

    await test.step("Гость: видит диалог подтверждения", async () => {
      await expect(guestDialog.confirmDialog).toBeVisible({
        timeout: 15_000,
      });
    });

    await test.step("Гость2: регистрируется через API", async () => {
      await registerUserViaApi(guest2Context.request, guest2);
    });

    const guest2Person = await test.step(
      "Гость2: находит хоста по навыку и открывает его страницу",
      () => findHostPage(guest2Page, skillTag, host.host.name),
    );
    const guest2Dialog = guest2Person.bookingDialog;

    await test.step("Гость2: видит имя хоста", async () => {
      await expect(guest2Person.nameHeading).toHaveText(host.host.name);
    });

    await test.step("Гость2: выбирает тот же свободный слот", async () => {
      await guest2Dialog.selectFirstSlot();
    });

    await test.step("Гость2: видит диалог подтверждения", async () => {
      await expect(guest2Dialog.confirmDialog).toBeVisible({
        timeout: 15_000,
      });
    });

    await test.step("Гость: подтверждает бронирование", async () => {
      await guestDialog.confirm();
    });

    await test.step("Гость: видит успешное бронирование", async () => {
      await expect(guestDialog.success).toBeVisible({
        timeout: 15_000,
      });
    });

    await test.step("Гость2: подтверждает бронирование", async () => {
      await guest2Dialog.confirm();
    });

    await test.step("Гость2: видит ошибку занятого слота", async () => {
      await expect(guest2Dialog.error).toBeVisible({
        timeout: 15_000,
      });
    });

    const guestBookings = new BookingsPage(guestPage);

    await test.step("Гость: открывает «Мои встречи»", async () => {
      await guestBookings.open();
    });

    await test.step("Гость: видит будущую встречу с хостом", async () => {
      await expect(guestBookings.firstCardName()).toHaveText(host.host.name, {
        timeout: 10_000,
      });
    });

    await test.step("Хост: открывает «Мои встречи»", async () => {
      await host.hostBookings.open();
    });

    await test.step("Хост: видит будущую встречу с гостем", async () => {
      await expect(host.hostBookings.firstCardName()).toHaveText(guest.name, {
        timeout: 10_000,
      });
    });
  });
});
