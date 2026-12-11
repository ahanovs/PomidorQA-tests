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
} from "../helpers/user";
import { createHostWithSkillAndSlot } from "../helpers/arrange";
import { CatalogPage } from "../pages/catalog-page";
import { PersonPage } from "../pages/person-page";

test.describe("Каталог: поиск по навыку", () => {
  const contexts: BrowserContext[] = [];

  let guest: ReturnType<typeof makeUser>;
  let guestPage: Page;
  let guestCatalog: CatalogPage;

  test.beforeEach(async ({ browser }) => {
    guest = makeUser("catalog-guest", Date.now());

    const guestContext = await browser.newContext();
    contexts.push(guestContext);

    guestPage = await guestContext.newPage();
    guestCatalog = new CatalogPage(guestPage);

    await registerUserViaApi(guestContext.request, guest);
  });

  test.afterEach(async () => {
    await cleanupUsersViaApi(contexts);
    contexts.length = 0;
  });

  test("по навыку находится участник со свободным слотом", async ({ browser }) => {
    const skillTag = `Playwright-search-${Date.now()}`;

    const host = await test.step("Хост: готовим профиль с навыком и свободным слотом", () =>
      createHostWithSkillAndSlot(browser, contexts, {
        role: "catalog-host",
        skillTag,
        slotTime: "12:00",
      }),
    );

    await test.step("Гость открывает каталог и ищет по навыку", async () => {
      await guestCatalog.open();
      await guestCatalog.findPersonBySkill(skillTag);
    });

    await test.step("Гость видит карточку хоста в выдаче", async () => {
      await expect(guestCatalog.personCard(host.host.name)).toBeVisible({
        timeout: 10_000,
      });
    });

    await test.step("Гость открывает карточку хоста", async () => {
      await guestCatalog.openPersonCard(host.host.name);
    });

    const guestPerson = new PersonPage(guestPage);

    await test.step("Карточка хоста содержит имя", async () => {
      await expect(guestPerson.nameHeading).toHaveText(host.host.name);
    });

    await test.step("На карточке есть календарь свободных слотов", async () => {
      await expect(guestPerson.bookingDialog.dayChip()).toBeVisible({
        timeout: 10_000,
      });
    });
  });

  test("по навыку без совпадений каталог показывает пустую выдачу", async () => {
    await test.step("Гость открывает каталог", async () => {
      await guestCatalog.open();
    });

    await test.step("Гость ищет несуществующий навык", async () => {
      await guestCatalog.findPersonBySkill(`NoSuchSkill-${Date.now()}`);
    });

    await test.step("Каталог показывает пустую выдачу", async () => {
      await expect(guestCatalog.emptyState).toBeVisible();
      await expect(guestCatalog.personCards).toHaveCount(0);
    });
  });

  test("участник не видит себя в собственном каталоге", async ({ browser }) => {
    const skillTag = `Playwright-search-${Date.now()}`;

    const host = await test.step("Хост: готовим профиль с навыком и свободным слотом", () =>
      createHostWithSkillAndSlot(browser, contexts, {
        role: "catalog-host-self",
        skillTag,
        slotTime: "12:00",
      }),
    );

    await test.step("Гость находит хоста по навыку", async () => {
      await guestCatalog.open();
      await guestCatalog.findPersonBySkill(skillTag);
    });

    await test.step("Гость видит карточку хоста", async () => {
      await expect(guestCatalog.personCard(host.host.name)).toBeVisible();
    });

    await test.step("Хост открывает каталог и ищет свой навык", async () => {
      await host.hostCatalog.open();
      await host.hostCatalog.findPersonBySkill(skillTag);
    });

    await test.step("Собственная карточка отсутствует в каталоге", async () => {
      await expect(host.hostCatalog.emptyState).toBeVisible();
      await expect(host.hostCatalog.personCards).toHaveCount(0);
    });
  });
});

test.describe("Каталог: поиск не выходит за раздел «могу помочь»", () => {
  test("поиск по навыку «хочу разобрать» не находит участника", async ({ browser }) => {
    const contexts: BrowserContext[] = [];
    const skillTag = `Wantlearn-${Date.now()}`;
    const slotTime = "12:00";
    let viewerContext: BrowserContext | undefined;

    try {
      const host = await test.step(
        "Хост: профиль с навыком «хочу разобрать» и свободным слотом",
        () =>
          createHostWithSkillAndSlot(browser, contexts, {
            role: "host-wantlearn",
            skillTag,
            skillType: "want_to_learn",
            slotTime,
          }),
      );

      viewerContext = await browser.newContext();
      const viewerCatalog = new CatalogPage(await viewerContext.newPage());

      await test.step(
        "Гость открывает каталог и ищет по навыку «хочу разобрать»",
        async () => {
          await viewerCatalog.open();
          await viewerCatalog.findPersonBySkill(skillTag);
        },
      );

      await test.step(
        "По требованию R8.3 участника в выдаче быть не должно",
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
  });
});
