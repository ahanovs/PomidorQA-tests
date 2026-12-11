import { type Locator, type Page } from "@playwright/test";

export class BookingDialog {
    readonly page: Page;

    readonly calendarDays: Locator;
    readonly calendarTimes: Locator;

    readonly confirmDialog: Locator;
    readonly confirmButton: Locator;
    readonly success: Locator;
    readonly error: Locator;

    constructor(page: Page) {
        this.page = page;

        this.calendarDays = page
            .getByRole("group", { name: "Дни со слотами" })
            .getByRole("button");

        this.calendarTimes = page
            .getByRole("group", { name: "Время слотов" })
            .getByRole("button");

        this.confirmDialog = page.getByRole("dialog");

        this.confirmButton = this.confirmDialog.getByRole("button", {
            name: "Подтвердить",
        });

        this.success = this.confirmDialog.getByRole("status");

        this.error = this.confirmDialog.getByRole("alert");
    }

    dayChip(): Locator {
        return this.calendarDays.first();
    }

    timeChip(): Locator {
        return this.calendarTimes.first();
    }

    timeChipAt(time: string): Locator {
        return this.calendarTimes.filter({ hasText: time });
    }

    private async waitUntilCalendarInteractive(): Promise<void> {
        await this.page.waitForFunction(
            () => {
                const chip = document.querySelector('[role="group"] button');
                return (
                    chip !== null &&
                    Object.keys(chip).some((k) => k.startsWith("__reactProps$"))
                );
            },
            undefined,
            { timeout: 15_000 },
        );
    }

    async selectFirstSlot(): Promise<void> {
        await this.waitUntilCalendarInteractive();
        await this.dayChip().click();
        await this.timeChip().click();
    }

    async selectSlotAt(time: string): Promise<void> {
        await this.waitUntilCalendarInteractive();
        await this.dayChip().click();
        await this.timeChipAt(time).click();
    }

    async confirm(): Promise<void> {
        await this.confirmButton.click();
    }

    async cancel(): Promise<void> {
        await this.confirmDialog
            .getByRole("button", { name: "Отмена" })
            .click();
    }
}
