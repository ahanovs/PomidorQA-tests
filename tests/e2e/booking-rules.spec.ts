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
import { bookHostSlot, findHostPage } from "../helpers/booking";
import type { BookingDialog } from "../pages/booking-dialog";

async function expectSlotAvailable(
    dialog: BookingDialog,
    slotTime: string,
): Promise<void> {
    await expect(dialog.calendarDays).toBeVisible({
        timeout: 10_000,
    });

    await expect(dialog.timeChipAt(slotTime)).toBeVisible({
        timeout: 10_000,
    });
}

test.describe("Бронирование: правила доступа", () => {
    const contexts: BrowserContext[] = [];

    test.afterEach(async () => {
        await cleanupUsersViaApi(contexts);
        contexts.length = 0;
    });

    test(
        "владелец не может забронировать собственный слот через интерфейс",
        async ({ browser }) => {
            const skillTag = `Own-slot-skill-${Date.now()}`;

            const host = await test.step("Участник: готовим профиль с навыком и свободным слотом", () =>
                createHostWithSkillAndSlot(browser, contexts, {
                    role: "own-slot",
                    skillTag,
                    slotTime: "13:00",
                }),
            );

            await test.step(
                "Участник открывает каталог и ищет собственный навык",
                async () => {
                    await host.hostCatalog.open();
                    await host.hostCatalog.findPersonBySkill(skillTag);
                },
            );

            await test.step(
                "Собственная карточка отсутствует, поэтому свой слот нельзя забронировать",
                async () => {
                    await expect(host.hostCatalog.personCards).toHaveCount(0);
                    await expect(host.hostCatalog.emptyState).toBeVisible();
                },
            );
        },
    );

    test(
        "ведущий отменяет бронь, после чего слот снова доступен другому гостю",
        async ({ browser }) => {
            test.setTimeout(60_000);

            const runId = Date.now();
            const skillTag = `Rebook-skill-${runId}`;
            const firstGuest = makeUser("rebook-first-guest", runId);
            const secondGuest = makeUser("rebook-second-guest", runId);
            const slotTime = "14:00";

            const host = await test.step("Ведущий: готовим профиль с навыком и свободным слотом", () =>
                createHostWithSkillAndSlot(browser, contexts, {
                    role: "rebook-host",
                    skillTag,
                    slotTime,
                }),
            );
            const hostName = host.host.name;
            const hostBookings = host.hostBookings;

            const firstGuestContext = await browser.newContext();
            contexts.push(firstGuestContext);

            const secondGuestContext = await browser.newContext();
            contexts.push(secondGuestContext);

            const firstGuestPage = await firstGuestContext.newPage();
            const secondGuestPage = await secondGuestContext.newPage();

            await test.step("Первый гость: регистрируется через API", async () => {
                await registerUserViaApi(firstGuestContext.request, firstGuest);
            });

            await test.step("Первый гость бронирует слот ведущего", () =>
                bookHostSlot(firstGuestPage, skillTag, hostName, slotTime),
            );

            await test.step("Ведущий: открывает «Мои встречи»", async () => {
                await hostBookings.open();
            });

            await test.step("Ведущий: видит встречу с первым гостем", async () => {
                await expect(
                    hostBookings.card(firstGuest.name),
                ).toBeVisible({
                    timeout: 10_000,
                });
            });

            await test.step("Ведущий: отменяет встречу", async () => {
                await hostBookings.cancelMeetingWith(firstGuest.name);
            });

            await test.step("Отменённая встреча видна ведущему в прошедших", async () => {
                await expect(
                    hostBookings.card(firstGuest.name),
                ).toHaveCount(0);

                await expect(
                    hostBookings.pastCard(firstGuest.name),
                ).toBeVisible({
                    timeout: 10_000,
                });
            });

            await test.step("Второй гость: регистрируется через API", async () => {
                await registerUserViaApi(
                    secondGuestContext.request,
                    secondGuest,
                );
            });

            const secondGuestPerson = await test.step(
                "Второй гость: находит ведущего и открывает его страницу",
                () => findHostPage(secondGuestPage, skillTag, hostName),
            );
            const secondGuestDialog = secondGuestPerson.bookingDialog;

            await test.step("Второй гость: видит освобождённый слот", async () => {
                await expectSlotAvailable(secondGuestDialog, slotTime);
            });

            await test.step("Второй гость: выбирает освобождённый слот", async () => {
                await secondGuestDialog.selectSlotAt(slotTime);
            });

            await test.step(
                "Открывается окно подтверждения повторного бронирования",
                async () => {
                    await expect(
                        secondGuestDialog.confirmDialog,
                    ).toBeVisible({
                        timeout: 15_000,
                    });
                },
            );

            await test.step(
                "Второй гость: подтверждает бронирование",
                async () => {
                    await secondGuestDialog.confirm();
                },
            );

            await test.step(
                "Бронирование второго гостя подтверждено",
                async () => {
                    await expect(
                        secondGuestDialog.success,
                    ).toBeVisible({
                        timeout: 15_000,
                    });
                },
            );

            await test.step("Ведущий: открывает «Мои встречи»", async () => {
                await hostBookings.open();
            });

            await test.step("Ведущий видит новую встречу со вторым гостем", async () => {
                await expect(
                    hostBookings.card(secondGuest.name),
                ).toBeVisible({
                    timeout: 10_000,
                });
            });
        },
    );
});
