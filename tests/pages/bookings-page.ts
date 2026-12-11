import { type Locator, type Page } from "@playwright/test";
import { ROUTES } from "../helpers/user";

export class BookingsPage {
    readonly page: Page;

    readonly upcomingSection: Locator;
    readonly pastSection: Locator;
    readonly upcomingCards: Locator;
    readonly pastCards: Locator;

    constructor(page: Page) {
        this.page = page;

        this.upcomingSection = page.getByTestId("upcoming-meetings");

        this.pastSection = page.locator("section").filter({
            has: page.getByRole("heading", {
                name: "Прошедшие и отменённые",
            }),
        });

        this.upcomingCards = this.upcomingSection.locator("[data-booking-id]");

        this.pastCards = this.pastSection.locator("[data-booking-id]");
    }

    async open(): Promise<void> {
        await this.page.goto(ROUTES.bookings);
    }

    firstCardName(): Locator {
        return this.upcomingCards.first().locator("p").first();
    }

    card(personName: string): Locator {
        return this.upcomingCards.filter({ hasText: personName });
    }

    async cancelFirstMeeting(): Promise<void> {
        await this.upcomingSection
            .getByRole("button", { name: "Отменить" })
            .click();
    }

    async cancelMeetingWith(personName: string): Promise<void> {
        await this.card(personName)
            .getByRole("button", { name: "Отменить" })
            .click();
    }

    pastCard(personName: string): Locator {
        return this.pastCards.filter({ hasText: personName });
    }

    pastCardName(): Locator {
        return this.pastCards.first().locator("p").first();
    }

    pastCardStatus(): Locator {
        return this.pastCards.first().locator("p").nth(1);
    }

    tooLateCancelWarning(): Locator {
        return this.page.getByText(/не позднее|2 час|нельзя отменить/i);
    }
}
