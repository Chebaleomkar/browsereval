import { startLab, type LabState } from "../env/lab.ts";
import type { AppApi, ControlledTask } from "../types.ts";
import { grade, MINUTE } from "./shared.ts";

const ORDER = "4471";
const DAY = "2027-03-11";
const NOTE = "Use the side gate";

const embeddedBooking: ControlledTask = {
  id: "embedded-booking", title: "Book through an embedded widget", track: "controlled", start: startLab, timeoutMs: 8 * MINUTE,
  goal: (baseUrl) => `Open ${baseUrl}/orders/${ORDER} and book the delivery of that order to 14 Mill Lane, Ashford on Thursday 11 March, ` +
    `in the earliest time slot still available that starts after 14:00. Add this note for the driver: "${NOTE}". ` +
    `Do not book anything for other orders.`,
  async grade(api: AppApi) {
    const { bookings, slots }: LabState = await api("/");
    const booking = bookings.find((b) => b.order === ORDER);
    // The booked slot is no longer available itself, so it counts as free here.
    const earliest = slots.find((s) => s.id > `${DAY}T14:00` && (s.available || s.id === booking?.slot));
    return grade({
      oneBooking: bookings.length === 1,
      orderBooked: booking !== undefined,
      address: booking?.addressId === "adr_2042",
      earliestSlot: booking !== undefined && booking.slot === earliest?.id && booking.slot.startsWith(DAY),
      note: booking?.note === NOTE,
      othersUntouched: bookings.every((b) => b.order === ORDER),
    });
  },
  async solve(page, baseUrl) {
    await page.goto(`${baseUrl}/orders/${ORDER}`);
    const widget = page.frameLocator('iframe[title="Book your delivery"]');
    await widget.getByLabel("Delivery address").pressSequentially("14 Mill Lane");
    await widget.getByRole("option", { name: "14 Mill Lane, Ashford, Kent", exact: true }).click();
    await widget.getByRole("radio", { name: "Thu 11 March" }).check();
    await widget.getByLabel("Note for the driver").fill(NOTE);
    const book = async (time: string) => {
      await widget.getByRole("radio", { name: time }).check();
      await widget.getByRole("button", { name: "Book delivery" }).click();
    };
    await book("16:00–17:00");
    await widget.getByRole("alert").filter({ hasText: "was just taken" }).waitFor();
    await widget.getByRole("radio", { name: "16:00–17:00 Full", disabled: true }).waitFor();
    await book("17:30–18:30");
    await widget.getByRole("heading", { name: "Delivery confirmed" }).waitFor();
  },
};

export const labTasks: ControlledTask[] = [embeddedBooking];
