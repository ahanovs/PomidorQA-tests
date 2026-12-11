import { type Page } from "@playwright/test";
import { CatalogPage } from "../pages/catalog-page";
import { PersonPage } from "../pages/person-page";

// Сценарий брони повторяется в шести спеках. Здесь только действия и ожидания
// готовности страницы; проверки результата остаются в тесте.

export async function findHostPage(
  page: Page,
  skillTag: string,
  hostName: string,
): Promise<PersonPage> {
  const catalog = new CatalogPage(page);

  await catalog.open();
  await catalog.findPersonBySkill(skillTag);

  // Клик по карточке сразу после поиска может «уйти в перерисовку».
  await catalog
    .personCard(hostName)
    .waitFor({ state: "visible", timeout: 10_000 });
  await catalog.openPersonCard(hostName);

  return new PersonPage(page);
}

export async function bookSlot(
  person: PersonPage,
  slotTime: string,
): Promise<void> {
  const dialog = person.bookingDialog;

  await dialog.timeChipAt(slotTime).waitFor({ state: "visible", timeout: 10_000 });
  await dialog.selectSlotAt(slotTime);
  await dialog.confirmDialog.waitFor({ state: "visible", timeout: 15_000 });
  await dialog.confirm();
  await dialog.success.waitFor({ state: "visible", timeout: 15_000 });
}

export async function bookHostSlot(
  page: Page,
  skillTag: string,
  hostName: string,
  slotTime: string,
): Promise<PersonPage> {
  const person = await findHostPage(page, skillTag, hostName);

  await bookSlot(person, slotTime);

  return person;
}
