import { expect, test, type BrowserContext } from "@playwright/test";
import {
    cleanupUsersViaApi,
    makeUser,
    registerUserViaApi,
} from "../helpers/user";
import { createHostWithSkillAndSlot } from "../helpers/arrange";
import { bookHostSlot, bookSlot } from "../helpers/booking";
import { BookingsPage } from "../pages/bookings-page";
import { CatalogPage } from "../pages/catalog-page";
import { PersonPage } from "../pages/person-page";

function moscowSlotInNinetyMinutes(): {
    date: string;
    time: string;
} {
    const soon = new Date(Date.now() + 90 * 60 * 1000);

    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Moscow",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    }).formatToParts(soon);

    const part = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((item) => item.type === type)?.value ?? "";

    return {
        date: `${part("year")}-${part("month")}-${part("day")}`,
        time: `${part("hour")}:${part("minute")}`,
    };
}

test.describe("Гость и ограничения бронирования PomidorQA", () => {
    test(
        "гость без регистрации видит каталог и страницу участника, но не может забронировать слот",
        async ({ browser }) => {
            const contexts: BrowserContext[] = [];
            const skillTag = `Playwright-${Date.now()}`;
            const slotTime = "12:00";
            let guestContext: BrowserContext | undefined;

            try {
                const host = await test.step("Хост: готовим профиль с навыком и свободным слотом", () =>
                    createHostWithSkillAndSlot(browser, contexts, {
                        role: "host",
                        skillTag,
                        slotTime,
                    }),
                );

                guestContext = await browser.newContext();
                const guestPage = await guestContext.newPage();
                const catalog = new CatalogPage(guestPage);
                const person = new PersonPage(guestPage);
                const dialog = person.bookingDialog;

                await test.step("Гость открывает каталог и ищет по навыку", async () => {
                    await catalog.open();
                    await catalog.findPersonBySkill(skillTag);
                });

                await test.step("Гость видит карточку хоста в выдаче", async () => {
                    await expect(catalog.personCard(host.host.name)).toBeVisible({
                        timeout: 10_000,
                    });
                });

                await test.step(
                    "Гость открывает страницу участника",
                    async () => {
                        await catalog.openPersonCard(host.host.name);
                    },
                );

                await test.step(
                    "Гость видит данные участника и свободный слот",
                    async () => {
                        await expect(person.nameHeading).toHaveText(host.host.name);
                        await expect(person.slotsTimezone).toBeVisible();
                        await expect(dialog.timeChipAt(slotTime)).toBeVisible({
                            timeout: 10_000,
                        });
                    },
                );

                await test.step("Гость выбирает слот", async () => {
                    await dialog.selectSlotAt(slotTime);
                });

                await test.step("Открывается окно подтверждения бронирования", async () => {
                    await expect(dialog.confirmDialog).toBeVisible({
                        timeout: 15_000,
                    });
                });

                await test.step("Гость подтверждает бронирование", async () => {
                    await dialog.confirm();
                });

                await test.step("Вместо брони гость видит предложение войти", async () => {
                    await expect(dialog.error).toBeVisible({
                        timeout: 10_000,
                    });

                    await expect(dialog.error).toContainText("Нужно войти");
                });
            } finally {
                await cleanupUsersViaApi(contexts);
                await guestContext?.close();
            }
        },
    );

    test(
        "после бронирования единственного слота участник пропадает из каталога (нет свободных слотов)",
        async ({ browser }) => {
            test.setTimeout(60_000);

            const contexts: BrowserContext[] = [];
            const runId = Date.now();
            const skillTag = `Api-${runId}`;
            const slotTime = "14:00";
            const guest = makeUser("guest-hidden", runId);
            let viewerContext: BrowserContext | undefined;

            try {
                const host = await test.step("Хост: готовим профиль с навыком и свободным слотом", () =>
                    createHostWithSkillAndSlot(browser, contexts, {
                        role: "host-hidden",
                        skillTag,
                        slotTime,
                    }),
                );

                const guestContext = await browser.newContext();
                contexts.push(guestContext);
                const guestPage = await guestContext.newPage();
                const catalog = new CatalogPage(guestPage);

                await test.step("Гость: регистрируется через API", async () => {
                    await registerUserViaApi(guestContext.request, guest);
                });

                await test.step(
                    "Гость открывает каталог и ищет хоста по навыку",
                    async () => {
                        await catalog.open();
                        await catalog.findPersonBySkill(skillTag);
                    },
                );

                await test.step(
                    "Гость видит хоста в каталоге до бронирования",
                    async () => {
                        await expect(catalog.personCard(host.host.name)).toBeVisible({
                            timeout: 10_000,
                        });
                    },
                );

                await test.step("Гость открывает страницу хоста", async () => {
                    await catalog.openPersonCard(host.host.name);
                });

                await test.step("Гость бронирует единственный слот хоста", () =>
                    bookSlot(new PersonPage(guestPage), slotTime),
                );

                viewerContext = await browser.newContext();
                const viewerCatalog = new CatalogPage(await viewerContext.newPage());

                await test.step(
                    "Зритель открывает каталог и ищет хоста по навыку",
                    async () => {
                        await viewerCatalog.open();
                        await viewerCatalog.findPersonBySkill(skillTag);
                    },
                );

                await test.step(
                    "После брони единственного слота хоста в каталоге нет",
                    async () => {
                        await expect(
                            viewerCatalog.personCard(host.host.name),
                        ).toHaveCount(0);
                    },
                );
            } finally {
                await cleanupUsersViaApi(contexts);
                await viewerContext?.close();
            }
        },
    );

    test(
        "нельзя отменить бронирование менее чем за 2 часа до начала",
        async ({ browser }) => {
            test.setTimeout(60_000);

            const contexts: BrowserContext[] = [];
            const runId = Date.now();
            const skillTag = `Testing-${runId}`;
            const guest = makeUser("guest-cancel", runId);
            const slot = moscowSlotInNinetyMinutes();

            try {
                const host = await test.step("Хост: готовим профиль с навыком и слотом менее чем через 2 часа", () =>
                    createHostWithSkillAndSlot(browser, contexts, {
                        role: "host-cancel",
                        skillTag,
                        slotTime: slot.time,
                        slotDate: slot.date,
                    }),
                );

                const guestContext = await browser.newContext();
                contexts.push(guestContext);
                const guestPage = await guestContext.newPage();
                const guestBookings = new BookingsPage(guestPage);

                await test.step("Гость: регистрируется через API", async () => {
                    await registerUserViaApi(guestContext.request, guest);
                });

                await test.step("Гость бронирует слот хоста", () =>
                    bookHostSlot(guestPage, skillTag, host.host.name, slot.time),
                );

                await test.step("Гость открывает «Мои встречи»", async () => {
                    await guestBookings.open();
                });

                await test.step(
                    "Забронированная встреча видна гостю",
                    async () => {
                        await expect(
                            guestBookings.card(host.host.name),
                        ).toBeVisible({
                            timeout: 10_000,
                        });
                    },
                );

                await test.step(
                    "Гость пытается отменить встречу",
                    async () => {
                        await guestBookings.cancelMeetingWith(host.host.name);
                    },
                );

                await test.step(
                    "Отмена менее чем за 2 часа запрещена — предупреждение видно",
                    async () => {
                        await expect(
                            guestBookings.tooLateCancelWarning(),
                        ).toBeVisible({
                            timeout: 10_000,
                        });
                    },
                );

                await test.step("Гость снова открывает «Мои встречи»", async () => {
                    await guestBookings.open();
                });

                await test.step(
                    "Бронь остаётся в «Моих встречах»",
                    async () => {
                        await expect(
                            guestBookings.card(host.host.name),
                        ).toBeVisible({
                            timeout: 10_000,
                        });
                    },
                );
            } finally {
                await cleanupUsersViaApi(contexts);
            }
        },
    );
});
