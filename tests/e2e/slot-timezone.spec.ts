import { expect, test, type BrowserContext } from "@playwright/test";
import {
    cleanupUsersViaApi,
    makeUser,
    registerUserViaApi,
} from "../helpers/user";
import { tomorrowDate } from "../helpers/dates";
import { PersonPage } from "../pages/person-page";
import { ProfilePage } from "../pages/profile-page";
import { SlotsPage } from "../pages/slots-page";

test.describe("Часовой пояс слотов", () => {
    test("время слота показывается в поясе владельца, а не зрителя", async ({
        browser,
    }) => {
        test.setTimeout(60_000);

        const contexts: BrowserContext[] = [];
        const host = makeUser("tz-host", Date.now());
        const slotTime = "16:00";

        try {
            const hostContext = await browser.newContext();
            contexts.push(hostContext);
            const hostPage = await hostContext.newPage();
            const hostProfile = new ProfilePage(hostPage);
            const hostSlots = new SlotsPage(hostPage);

            const registered = await test.step(
                "Хост: регистрируется через API",
                () => registerUserViaApi(hostContext.request, host),
            );

            await test.step("Хост меняет часовой пояс на Asia/Yekaterinburg", async () => {
                await hostProfile.open();
                await hostProfile.changeTimezoneAndSave("Asia/Yekaterinburg");
            });

            await test.step("Хост создаёт слот на 16:00 по своему поясу", async () => {
                await hostSlots.open();
                await hostSlots.addSlot(tomorrowDate(), slotTime);
            });

            await test.step("Слот появился в списке", async () => {
                await expect(hostSlots.slotCard(slotTime)).toBeVisible({
                    timeout: 10_000,
                });
            });

            const guestContext = await browser.newContext();
            contexts.push(guestContext);
            const guestPerson = new PersonPage(await guestContext.newPage());
            const dialog = guestPerson.bookingDialog;

            await test.step(
                "Гость из Europe/Moscow открывает страницу участника",
                async () => {
                    await guestPerson.open(registered.id);
                },
            );

            await test.step(
                "Время слота — в поясе владельца: 16:00, а не 13:00 по Москве",
                async () => {
                    await expect(dialog.timeChipAt(slotTime)).toBeVisible({
                        timeout: 10_000,
                    });

                    await expect(dialog.timeChipAt("13:00")).toHaveCount(0);

                    await expect(guestPerson.slotsTimezone).toContainText(
                        "Asia/Yekaterinburg",
                    );
                },
            );
        } finally {
            await cleanupUsersViaApi(contexts);
        }
    });
});
