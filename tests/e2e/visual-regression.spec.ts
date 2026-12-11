import {
  expect,
  test,
  type BrowserContext,
} from "@playwright/test";
import {
  cleanupUsersViaApi,
  registerUserViaApi,
  ROUTES,
  type TestUser,
} from "../helpers/user";
import { LoginPage } from "../pages/login-page";
import { CatalogPage } from "../pages/catalog-page";
import { ProfilePage } from "../pages/profile-page";

// Базлайны снимаются и сравниваются в CI на Linux-раннере: рендер
// платформозависим (шрифты, сглаживание), локальные скриншоты Windows
// с Linux-базлайнами не сравнимы. Обновление — workflow_dispatch
// с input update-snapshots, см. README «Визуальная регрессия».
test.skip(!process.env.CI, "базлайны снимаются и сверяются в CI (Linux)");

test.describe("Визуальная регрессия", () => {
  const contexts: BrowserContext[] = [];

  test.afterEach(async () => {
    await cleanupUsersViaApi(contexts);
    contexts.length = 0;
  });

  test("экран входа соответствует базлайну", async ({ page }) => {
    const loginPage = new LoginPage(page);

    await test.step("Гость открывает страницу входа", async () => {
      await loginPage.open();
    });

    await test.step("Форма входа отрисована", async () => {
      await expect(loginPage.submitButton).toBeVisible();
    });

    await test.step("Экран входа не отличается от базлайна", async () => {
      await expect(page).toHaveScreenshot("login.png", {
        animations: "disabled",
        maxDiffPixelRatio: 0.01,
      });
    });
  });

  test("пустая выдача каталога соответствует базлайну", async ({ page }) => {
    const catalog = new CatalogPage(page);
    const skillTag = `NoSuchSkill-${Date.now()}`;

    await test.step("Гость открывает каталог и ищет несуществующий навык", async () => {
      await catalog.open();
      await catalog.findPersonBySkill(skillTag);
    });

    await test.step("Каталог показывает пустую выдачу", async () => {
      await expect(catalog.emptyState).toBeVisible();
    });

    await test.step("Пустая выдача не отличается от базлайна", async () => {
      await expect(page).toHaveScreenshot("catalog-empty.png", {
        animations: "disabled",
        maxDiffPixelRatio: 0.01,
      });
    });
  });

  test("профиль свежего участника соответствует базлайну", async ({
    browser,
  }) => {
    // Имя фиксировано, email уникален: базлайн требует одинакового
    // отображения, а регистрация — уникальный email. Отступление от
    // makeUser осознанное, ради детерминизма скриншота.
    const user: TestUser = {
      name: "Визуальная Регрессия",
      email: `visual-${Date.now()}@example.com`,
      password: "testpass123",
    };

    const context = await browser.newContext();
    contexts.push(context);
    const profilePage = new ProfilePage(await context.newPage());

    await test.step("Создаём участника через API", async () => {
      await registerUserViaApi(context.request, user);
    });

    await test.step("Открываем профиль", async () => {
      await profilePage.open();
    });

    await test.step("В поле имени — имя из регистрации", async () => {
      await expect(profilePage.profileNameInput).toHaveValue(user.name);
    });

    await test.step("Профиль не отличается от базлайна", async () => {
      await expect(profilePage.page).toHaveScreenshot("profile.png", {
        animations: "disabled",
        maxDiffPixelRatio: 0.01,
      });
    });
  });
});
