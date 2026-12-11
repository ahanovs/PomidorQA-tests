import { type Locator, type Page } from "@playwright/test";
import { ROUTES } from "../helpers/user";

export class CatalogPage {
    readonly page: Page;

    readonly skillInput: Locator;
    readonly searchSubmit: Locator;
    readonly personCards: Locator;
    readonly emptyState: Locator;

    constructor(page: Page) {
        this.page = page;

        this.skillInput = page.getByLabel("Навык");
        this.searchSubmit = page.getByRole("button", {
            name: "Найти",
        });
        this.personCards = page.getByTestId("person-card");
        this.emptyState = page.getByText(
            "Пока никого не нашли по этому фильтру",
        );
    }

    async open(): Promise<void> {
        await this.page.goto(ROUTES.catalog);
    }

    async findPersonBySkill(skillTag: string): Promise<void> {
        await this.skillInput.fill(skillTag);
        await this.searchSubmit.click();
    }

    personCard(name: string): Locator {
        return this.personCards.filter({ hasText: name });
    }

    async openPersonCard(name: string): Promise<void> {
        await this.personCard(name).click();
    }
}
