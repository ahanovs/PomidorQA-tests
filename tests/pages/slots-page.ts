import { type Locator, type Page } from "@playwright/test";
import { ROUTES } from "../helpers/user";

export class SlotsPage {
    readonly page: Page;

    readonly dateInput: Locator;
    readonly timeInput: Locator;
    readonly addSubmit: Locator;
    readonly cards: Locator;

    constructor(page: Page) {
        this.page = page;

        this.dateInput = page.getByLabel("Дата");
        this.timeInput = page.getByLabel("Время");
        this.addSubmit = page.getByRole("button", {
            name: "Добавить слот",
        });
        this.cards = page.locator("[data-slot-id]");
    }

    async open(): Promise<void> {
        await this.page.goto(ROUTES.slots);
    }

    async addSlot(date: string, time: string): Promise<void> {
        await this.dateInput.fill(date);
        await this.timeInput.fill(time);
        await this.addSubmit.click();
    }

    slotCard(time: string): Locator {
        return this.cards.filter({ hasText: time });
    }

    async deleteSlot(time: string): Promise<void> {
        await this.deleteButton(time).click();
    }

    deleteButton(time: string): Locator {
        return this.slotCard(time).getByRole("button", { name: "Удалить" });
    }
}
