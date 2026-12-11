import {
    expect,
    test,
    type BrowserContext,
    type Page,
} from "@playwright/test";
import {
    cleanupUsersViaApi,
    makeUser,
    registerUserViaApi,
    type TestUser,
} from "../helpers/user";
import { tomorrowDate, yesterdayDate } from "../helpers/dates";
import { bookHostSlot } from "../helpers/booking";
import { ProfilePage } from "../pages/profile-page";
import { SlotsPage } from "../pages/slots-page";

test.describe("Слоты: создание, удаление, валидация", () => {
    const contexts: BrowserContext[] = [];
    let page: Page;
    let slotsPage: SlotsPage;
    let owner: TestUser;

    test.beforeEach(async ({ browser }) => {
        const context = await browser.newContext();
        contexts.push(context);

        owner = makeUser("slots", Date.now());
        await registerUserViaApi(context.request, owner);

        page = await context.newPage();
        slotsPage = new SlotsPage(page);
    });

    test.afterEach(async () => {
        await cleanupUsersViaApi(contexts);
        contexts.length = 0;
    });

    test("слот создаётся и виден в списке", async () => {
        const time = "10:00";

        await test.step("Открываем страницу слотов", async () => {
            await slotsPage.open();
        });

        await test.step("Добавляем слот на завтра", async () => {
            await slotsPage.addSlot(tomorrowDate(), time);
        });

        await test.step("Слот появился в списке", async () => {
            await expect(slotsPage.slotCard(time)).toBeVisible({
                timeout: 10_000,
            });
        });
    });

    test("нельзя создать слот в прошлом", async () => {
        const time = "10:00";

        await test.step("Открываем страницу слотов", async () => {
            await slotsPage.open();
        });

        await test.step("Пытаемся добавить слот на вчера", async () => {
            await slotsPage.addSlot(yesterdayDate(), time);
        });

        await test.step("Слот не появился", async () => {
            await expect(slotsPage.cards).toHaveCount(0);
        });
    });

    test("свободный слот можно удалить", async () => {
        const time = "11:00";

        await test.step("Открываем страницу слотов", async () => {
            await slotsPage.open();
        });

        await test.step("Добавляем свободный слот на завтра", async () => {
            await slotsPage.addSlot(tomorrowDate(), time);
        });

        await test.step("Свободный слот появился в списке", async () => {
            await expect(slotsPage.slotCard(time)).toBeVisible({
                timeout: 10_000,
            });
        });

        await test.step("Удаляем свободный слот", async () => {
            await slotsPage.deleteSlot(time);
        });

        await test.step("Слот исчез из списка", async () => {
            await expect(slotsPage.slotCard(time)).not.toBeVisible({
                timeout: 10_000,
            });
        });
    });

    test("booked-слот нельзя удалить", async ({ browser }) => {
        test.setTimeout(60_000);

        const skillTag = `Booked-slot-${Date.now()}`;
        const time = "12:00";
        const guest = makeUser("guest", Date.now());
        const ownerProfile = new ProfilePage(page);

        await test.step("Владелец добавляет навык для поиска", async () => {
            await ownerProfile.open();
            await ownerProfile.addCanHelpSkill(skillTag);
        });

        await test.step("Навык виден в профиле владельца", async () => {
            await expect(ownerProfile.canHelpSkills).toContainText(skillTag);
        });

        await test.step("Владелец создаёт свободный слот на завтра", async () => {
            await slotsPage.open();
            await slotsPage.addSlot(tomorrowDate(), time);
        });

        await test.step("Свободный слот виден владельцу", async () => {
            await expect(slotsPage.slotCard(time)).toBeVisible({
                timeout: 10_000,
            });
        });

        const guestContext = await browser.newContext();
        contexts.push(guestContext);

        const guestPage = await guestContext.newPage();

        await test.step("Гость регистрируется через API", async () => {
            await registerUserViaApi(guestContext.request, guest);
        });

        await test.step("Гость бронирует слот владельца", () =>
            bookHostSlot(guestPage, skillTag, owner.name, time),
        );

        await test.step("Владелец открывает страницу слотов", async () => {
            await slotsPage.open();
        });

        await test.step("У забронированного слота нет кнопки «Удалить»", async () => {
            await expect(slotsPage.deleteButton(time)).toHaveCount(0);
        });
    });
});
