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
import { bookHostSlot } from "../helpers/booking";
import { BookingsPage } from "../pages/bookings-page";

test.describe("Бронирование: отмена встречи", () => {
  const contexts: BrowserContext[] = [];

  test.afterEach(async () => {
    await cleanupUsersViaApi(contexts);
    contexts.length = 0;
  });

  test("гость отменяет встречу, и отмена сохраняется у гостя и хоста после reload", async ({
    browser,
  }) => {
    test.setTimeout(60_000);

    const runId = Date.now();
    const skillTag = `Playwright-cancel-${runId}`;
    const guest = makeUser("guest", runId);

    const guestContext = await browser.newContext();
    contexts.push(guestContext);

    const guestPage = await guestContext.newPage();
    const guestBookings = new BookingsPage(guestPage);

    const host = await test.step("Хост: готовим профиль с навыком и свободным слотом на завтра", () =>
      createHostWithSkillAndSlot(browser, contexts, {
        role: "host",
        skillTag,
        slotTime: "12:00",
      }),
    );

    await test.step("Хост: видит добавленный слот", async () => {
      await expect(host.hostSlots.slotCard("12:00")).toBeVisible({
        timeout: 10_000,
      });
    });

    await test.step("Гость: регистрируется через API", async () => {
      await registerUserViaApi(guestContext.request, guest);
    });

    await test.step("Гость бронирует слот хоста", () =>
      bookHostSlot(guestPage, skillTag, host.host.name, "12:00"),
    );

    await test.step("Гость: открывает «Мои встречи»", async () => {
      await guestBookings.open();
    });

    await test.step("Гость: видит будущую встречу с хостом", async () => {
      await expect(guestBookings.firstCardName()).toHaveText(host.host.name, {
        timeout: 10_000,
      });
    });

    await test.step("Гость: отменяет встречу", async () => {
      await guestBookings.cancelFirstMeeting();
    });

    await test.step("Гость: будущих встреч больше нет", async () => {
      await expect(guestBookings.upcomingCards).toHaveCount(0);
    });

    await test.step("Гость: видит отменённую встречу в прошедших", async () => {
      await expect(guestBookings.pastCardName()).toHaveText(host.host.name);
      await expect(guestBookings.pastCardStatus()).toContainText(
        "отменено",
      );
    });

    await test.step("Гость: у отменённой встречи нет кнопки «Отменить»", async () => {
      const pastCard = guestBookings.pastCard(host.host.name);
      await expect(pastCard).toBeVisible();
      await expect(
        pastCard.getByRole("button", { name: "Отменить" }),
      ).toHaveCount(0);
    });

    await test.step("Гость: перезагружает страницу", async () => {
      await guestPage.reload();
    });

    await test.step("После reload гость видит отменённую встречу", async () => {
      await expect(guestBookings.pastCardName()).toHaveText(host.host.name, {
        timeout: 10_000,
      });
      await expect(guestBookings.pastCardStatus()).toContainText(
        "отменено",
      );
    });

    await test.step("Хост: открывает «Мои встречи»", async () => {
      await host.hostBookings.open();
    });

    await test.step("Хост: перезагружает страницу", async () => {
      await host.hostPage.reload();
    });

    await test.step("После reload хост не видит будущую встречу", async () => {
      await expect(host.hostBookings.upcomingCards).toHaveCount(0, {
        timeout: 10_000,
      });
    });

    await test.step("После reload хост видит отменённую встречу", async () => {
      await expect(host.hostBookings.pastCardName()).toHaveText(guest.name, {
        timeout: 10_000,
      });
      await expect(host.hostBookings.pastCardStatus()).toContainText(
        "отменено",
      );
    });
  });
});
