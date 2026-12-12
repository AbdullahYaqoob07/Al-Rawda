import { test, expect } from "@playwright/test";
import { enterClassroomWithCode, PARENT, signInFamily, signInTeacher, signOutViaDemo } from "./helpers";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n");

test("a parent sends payment proof and the teacher confirms payment from the conversation", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInFamily(page, PARENT, "/family/messages");
  await expect(page.getByRole("heading", { level: 1, name: "Messages" })).toBeVisible();
  const log = page.getByRole("log");
  await expect(log).toContainText("Bank transfer details");
  await expect(log).toContainText("AR-1057");

  await page.locator('form input[type="file"]').setInputFiles({ name: "transfer.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("list", { name: "Files to send" })).toContainText("transfer.png");
  await expect(page.getByLabel("This is proof of my payment")).toBeChecked();
  await page.getByLabel("Message", { exact: true }).fill("Transfer sent today with the reference AR-1057.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(log).toContainText("Transfer sent today with the reference AR-1057.");
  await expect(log).toContainText("Payment proof");
  await expect(log.getByRole("link", { name: /Open transfer\.png/ })).toBeVisible();
  await signOutViaDemo(page);

  // Unread counts show in the nav (Hana's family is also waiting) and in the inbox on small screens.
  await page.setViewportSize({ width: 390, height: 844 });
  await signInTeacher(page, "/teach/messages");
  const row = page.getByRole("button", { name: /Maryam Hassan.*Idris/ });
  await expect(row).toContainText("1 new");
  await row.click();
  await expect(page).toHaveURL(/enrollment=enr-idris/);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(row).not.toContainText("1 new");
  await expect(page.getByRole("log")).toContainText("Transfer sent today");
  await page.getByRole("button", { name: "Confirm payment" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Confirm payment" }).click();
  await expect(page.getByText("Payment confirmed. Idris’s classroom is open.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm payment" })).toHaveCount(0);
});

test("a teacher shares one file with a class and the class's students see it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInTeacher(page, "/teach/materials");
  await page.getByRole("button", { name: "Share a material" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Week 2 reading sheet");
  await dialog.getByLabel("Note for students").fill("Read it twice before class.");
  await dialog.getByLabel("Subject").selectOption("arabic");
  await dialog.locator('input[type="file"]').setInputFiles({ name: "reading-sheet.pdf", mimeType: "application/pdf", buffer: PDF });
  await expect(dialog.getByRole("list", { name: "Chosen files" })).toContainText("reading-sheet.pdf");

  // Nothing chosen yet: the audience is required.
  await dialog.getByRole("button", { name: "Share material", exact: true }).click();
  await expect(dialog.getByText("Choose at least one cohort or class.")).toBeVisible();

  await dialog.getByText("Choose single classes").first().click();
  await dialog.getByRole("checkbox", { name: /Week 2 Arabic/ }).first().check();
  await dialog.getByRole("button", { name: "Share material", exact: true }).click();
  await expect(page.getByText("Shared “Week 2 reading sheet”.")).toBeVisible();
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Week 2 reading sheet" }) });
  await expect(card).toContainText("Pilot group A: Week 2 Arabic");
  await expect(card).toContainText("visible to 2 students now");
  await signOutViaDemo(page);

  await enterClassroomWithCode(page, "Amina");
  await page.goto("/learn/materials");
  const item = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Week 2 reading sheet" }) });
  await expect(item).toContainText("for Week 2 Arabic");
  await expect(item).toContainText("reading-sheet.pdf");
  await page.getByRole("radio", { name: "Qur’an" }).click();
  await expect(page.getByRole("heading", { name: "Week 2 reading sheet" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Short vowels practice" })).toBeVisible();
});
