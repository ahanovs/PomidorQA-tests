import { type Locator, type Page } from "@playwright/test";
import { personRoute } from "../helpers/user";
import { BookingDialog } from "./booking-dialog";

export class PersonPage {
    readonly page: Page;

    readonly nameHeading: Locator;
    readonly bio: Locator;
    readonly telegram: Locator;
    readonly slotsTimezone: Locator;

    readonly bookingDialog: BookingDialog;

    constructor(page: Page) {
        this.page = page;

        this.nameHeading = page.getByRole("heading", { level: 1 });
        this.bio = this.nameHeading.locator("xpath=following-sibling::p[1]");
        this.telegram = this.nameHeading.locator(
            "xpath=following-sibling::p[2]",
        );
        this.slotsTimezone = page.getByTestId("slots-timezone");

        this.bookingDialog = new BookingDialog(page);
    }

    async open(id: string): Promise<void> {
        await this.page.goto(personRoute(id));
    }

    canHelpSkill(skillTag: string): Locator {
        return this.page
            .getByText("Может помочь с", { exact: true })
            .locator("xpath=following-sibling::div[1]")
            .locator(`[data-skill-tag="${skillTag}"]`);
    }

    wantToLearnSkill(skillTag: string): Locator {
        return this.page
            .getByText("Хочет разобрать", { exact: true })
            .locator("xpath=following-sibling::div[1]")
            .locator(`[data-skill-tag="${skillTag}"]`);
    }
}
