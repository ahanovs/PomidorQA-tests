import { expect, test, type BrowserContext } from "@playwright/test";
import {
    cleanupUsersViaApi,
    makeUser,
    registerUserViaApi,
} from "../helpers/user";
import { createHostWithSkillAndSlot } from "../helpers/arrange";
import { bookHostSlot, findHostPage } from "../helpers/booking";
import { BookingsPage } from "../pages/bookings-page";

test.describe("Состояние после бронирования", () => {
    test(
        "забронированный слот не показывается на странице участника",
        async ({ browser }) => {
            test.setTimeout(60_000);

            const contexts: BrowserContext[] = [];
            const runId = Date.now();
            const skillTag = `Booking-${runId}`;
            const slotTime = "12:00";
            const guest = makeUser("guest-state", runId);

            try {
                const host = await test.step(
                    "Хост: готовим профиль с навыком и свободным слотом",
                    () =>
                        createHostWithSkillAndSlot(browser, contexts, {
                            role: "host-state",
                            skillTag,
                            slotTime,
                        }),
                );

                const guestContext = await browser.newContext();
                contexts.push(guestContext);
                const guestPage = await guestContext.newPage();

                await test.step("Гость: регистрируется через API", async () => {
                    await registerUserViaApi(guestContext.request, guest);
                });

                const guestPerson = await test.step(
                    "Гость бронирует слот хоста",
                    () =>
                        bookHostSlot(
                            guestPage,
                            skillTag,
                            host.host.name,
                            slotTime,
                        ),
                );

                await test.step(
                    "Гость снова открывает страницу участника",
                    async () => {
                        await guestPerson.open(host.hostId);
                    },
                );

                await test.step(
                    "Профиль виден, забронированного слота нет",
                    async () => {
                        await expect(guestPerson.nameHeading).toHaveText(
                            host.host.name,
                            { timeout: 10_000 },
                        );

                        await expect(
                            guestPerson.bookingDialog.timeChipAt(slotTime),
                        ).toHaveCount(0);
                    },
                );
            } finally {
                await cleanupUsersViaApi(contexts);
            }
        },
    );

    test(
        "закрытие окна подтверждения не создаёт бронирование",
        async ({ browser }) => {
            test.setTimeout(60_000);

            const contexts: BrowserContext[] = [];
            const runId = Date.now();
            const skillTag = `Close-${runId}`;
            const slotTime = "12:00";
            const guest = makeUser("guest-close", runId);

            try {
                const host = await test.step(
                    "Хост: готовим профиль с навыком и свободным слотом",
                    () =>
                        createHostWithSkillAndSlot(browser, contexts, {
                            role: "host-close",
                            skillTag,
                            slotTime,
                        }),
                );

                const guestContext = await browser.newContext();
                contexts.push(guestContext);
                const guestPage = await guestContext.newPage();

                await test.step("Гость: регистрируется через API", async () => {
                    await registerUserViaApi(guestContext.request, guest);
                });

                const guestPerson = await test.step(
                    "Гость ищет хоста по навыку и открывает его страницу",
                    () => findHostPage(guestPage, skillTag, host.host.name),
                );
                const dialog = guestPerson.bookingDialog;

                await test.step("Гость выбирает слот", async () => {
                    await dialog.selectSlotAt(slotTime);
                });

                await test.step("Открывается окно подтверждения", async () => {
                    await expect(dialog.confirmDialog).toBeVisible({
                        timeout: 15_000,
                    });
                });

                await test.step("Гость закрывает окно кнопкой «Отмена»", async () => {
                    await dialog.cancel();
                });

                await test.step("Окно закрылось", async () => {
                    await expect(dialog.confirmDialog).toBeHidden({
                        timeout: 10_000,
                    });
                });

                const guestBookings = new BookingsPage(guestPage);

                await test.step("Гость открывает «Мои встречи»", async () => {
                    await guestBookings.open();
                });

                await test.step("Бронирования нет в «Моих встречах»", async () => {
                    await expect(guestBookings.upcomingCards).toHaveCount(0);

                    await expect(guestBookings.pastCards).toHaveCount(0);
                });

                await test.step("Гость снова открывает страницу участника", async () => {
                    await guestPerson.open(host.hostId);
                });

                await test.step("Слот хоста остаётся свободным", async () => {
                    await expect(dialog.timeChipAt(slotTime)).toBeVisible({
                        timeout: 10_000,
                    });
                });
            } finally {
                await cleanupUsersViaApi(contexts);
            }
        },
    );
});
