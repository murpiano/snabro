import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";

async function expectOpaque(layer: import("@playwright/test").Locator) {
  const minimumOpacity = await layer.evaluate(
    (element) =>
      new Promise<number>((resolve) => {
        const samples: number[] = [];
        function sample() {
          samples.push(Number(getComputedStyle(element).opacity));
          if (samples.length === 6) resolve(Math.min(...samples));
          else requestAnimationFrame(sample);
        }
        sample();
      }),
  );
  expect(minimumOpacity).toBe(1);
}

test.beforeEach(async ({ page }) => {
  await page.goto("./#order/853933");
  await expect(
    page.getByRole("heading", { name: "Заявка № 853933" }),
  ).toBeVisible();
});
async function advanceToReview(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "Следующий этап" }).click();
  await page.getByRole("button", { name: "Следующий этап" }).click();
  await expect(
    page.getByRole("heading", { name: "Проверьте предложение" }),
  ).toBeVisible();
}

test("shows the original partial order and explains its missing price", async ({
  page,
}) => {
  await expect(page.locator(".amount")).toHaveText(/131\s786\s₽/);
  await expect(page.locator(".item-row")).toHaveCount(10);
  await expect(page.locator(".item-row").last()).toContainText("Уточняется");
  await expect(
    page.getByRole("button", { name: "Счёт ещё не готов" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "В подборе 1", exact: true }).click();
  await expect(page.locator(".item-row")).toHaveCount(1);
  await expect(page.locator(".item-row")).toContainText("Тройник DN160/110");
  await expect(page.locator(".amount")).toHaveText(/131\s786\s₽/);
  await page.getByRole("button", { name: "Подобраны 9", exact: true }).click();
  await expect(page.locator(".item-row")).toHaveCount(9);
});

test("selects alternative offers and excludes insufficient stock", async ({
  page,
}) => {
  await page.locator(".product-toggle").first().click();
  await expect(page.locator(".offer-option input").last()).toBeDisabled();
  await page.locator(".offer-option input").nth(1).check();
  await expect(page.locator(".amount")).toHaveText(/134\s722\s₽/);
  await page
    .getByRole("button", { name: "Сроки 1 раб. день", exact: true })
    .click();
  await expect(page.locator(".amount")).toHaveText(/155\s534\s₽/);
  await expect(page.locator(".payment-line").last()).toContainText(
    "1 раб. день",
  );
  await page.getByRole("button", { name: /Цена 131/ }).click();
  await expect(page.locator(".amount")).toHaveText(/131\s786\s₽/);
});

test("approves the proposal, downloads its actual PDF and locks selection", async ({
  page,
}) => {
  await advanceToReview(page);
  await expect(page.locator(".amount")).toHaveText(/138\s926\s₽/);
  await page.locator(".product-toggle").first().click();
  await page.locator(".offer-option input").nth(1).check();
  await page
    .getByRole("button", { name: "Подтвердить предложение", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Предложение согласовано", exact: true }),
  ).toBeVisible();
  await page.locator(".product-toggle").first().click();
  await expect(page.locator(".offer-option input").first()).toBeDisabled();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать счёт", exact: true }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).not.toBeNull();
  expect((await readFile(path!)).subarray(0, 5).toString()).toBe("%PDF-");
  const text = execFileSync("pdftotext", ["-layout", path!, "-"], {
    encoding: "utf8",
  });
  expect(text).toContain("ООО Учебный покупатель");
  expect(text).toContain("ТехКомплект");
  expect(text).toContain("141 862");
  expect(text).toContain("DEMO-853933");
  await page
    .getByRole("button", { name: "Подтвердить оплату", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Выполняется", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Все заявки", exact: true }).click();
  await page.getByRole("link", { name: "Счета", exact: true }).click();
  await expect(page.locator(".documents-table")).toContainText("Оплачено");
});

test("cancels safely and restores focus when the dialog is dismissed", async ({
  page,
}) => {
  const trigger = page.getByRole("button", {
    name: "Отменить заявку",
    exact: true,
  });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expectOpaque(dialog);
  await expect(
    dialog.getByRole("button", { name: "Продолжить работу" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog
    .getByRole("button", { name: "Отменить заявку", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Заявка отменена" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Воспроизвести" }),
  ).toBeDisabled();
  await page.locator(".product-toggle").first().click();
  await expect(page.locator(".offer-option input").first()).toBeDisabled();
  await page.getByRole("link", { name: "Все заявки", exact: true }).click();
  await page.getByRole("link", { name: "Отменены 1" }).click();
  await expect(page.locator(".order-row")).toContainText("Заявка отменена");
});

test("keeps company state separate across switches and reloads", async ({
  page,
}) => {
  await advanceToReview(page);
  await page
    .getByRole("button", { name: "Подтвердить предложение", exact: true })
    .click();
  await page.getByRole("link", { name: "Все заявки", exact: true }).click();
  await page.locator(".company-select").click();
  await page
    .getByRole("menuitem", { name: "ООО «Север Проект»", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Заявок пока нет" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Получить заявку" }).click();
  await page.getByRole("button", { name: "Пауза", exact: true }).click();
  await page.reload();
  await expect(page.locator(".order-row")).toContainText("Заявка получена");
  await page.locator(".company-select").click();
  await page
    .getByRole("menuitem", { name: "ООО Учебный покупатель", exact: true })
    .click();
  await expect(page.locator(".order-row")).toContainText(
    "Предложение согласовано",
  );
  await page.getByRole("link", { name: "Счета", exact: true }).click();
  await expect(page.locator(".documents-table")).toContainText("138");
});

test("recovers from a failed PDF resource request without duplicate downloads", async ({
  page,
}) => {
  await advanceToReview(page);
  await page.route("**/fonts/*.ttf", (route) => route.abort());
  await page.getByRole("button", { name: "Скачать счёт", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Не удалось создать счёт",
  );
  await page.unroute("**/fonts/*.ttf");
  const promise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать счёт", exact: true }).click();
  await promise;
  await expect(page.getByRole("alert")).toBeHidden();
});

test("has no automatic accessibility violations on the main screens and dialog", async ({
  page,
}) => {
  const scan = async () =>
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
  await scan();
  await page.locator(".product-toggle").first().click();
  await scan();
  await page
    .getByRole("button", { name: "Отменить заявку", exact: true })
    .click();
  await scan();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Все заявки", exact: true }).click();
  await scan();
  await page.locator(".status-trigger").focus();
  await page.keyboard.press("Enter");
  await expectOpaque(page.getByRole("dialog", { name: "Этапы заявки" }));
  await scan();
  await page.keyboard.press("Escape");
  await page.locator(".company-select").focus();
  await page.keyboard.press("Enter");
  await expectOpaque(page.getByRole("menu"));
  await scan();
  await page.keyboard.press("Escape");
});

test("reflows without horizontal scrolling and preserves the reference user menu", async ({
  page,
}) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(page.locator(".user-menu")).toHaveCSS("height", "32px");
    await expect(page.locator(".user-menu")).toHaveCSS("width", "72px");
  }
  await page.setViewportSize({ width: 320, height: 900 });
  await page.locator(".product-toggle").first().click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "Все заявки", exact: true }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("pauses automatic progress and stops at cancellation", async ({
  page,
}) => {
  await page.getByRole("link", { name: "Все заявки", exact: true }).click();
  await page.getByRole("button", { name: "Сброс", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Пауза", exact: true }),
  ).toBeEnabled();
  await expect(page.locator(".order-row")).toBeVisible({ timeout: 8000 });
  await expect(page.locator(".order-row")).toContainText("Подбор товаров", {
    timeout: 10000,
  });
  await page.getByRole("button", { name: "Пауза", exact: true }).click();
  const fill = await page
    .locator(".order-row")
    .evaluate((el) => getComputedStyle(el).backgroundSize);
  const count = await page.locator(".order-row td").nth(2).innerText();
  await page.waitForTimeout(1500);
  expect(
    await page
      .locator(".order-row")
      .evaluate((el) => getComputedStyle(el).backgroundSize),
  ).toBe(fill);
  await expect(page.locator(".order-row td").nth(2)).toHaveText(count);
  await page.locator(".order-link").click();
  await page
    .getByRole("button", { name: "Отменить заявку", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Отменить заявку", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Заявка отменена" }),
  ).toBeFocused();
});

test("preserves prototype attention motion and translucent row progress", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await advanceToReview(page);
  const button = page.getByRole("button", {
    name: "Подтвердить предложение",
    exact: true,
  });
  const orbit = button.locator(".action-orbit");
  const buttonBox = await button.boundingBox();
  const orbitBox = await orbit.boundingBox();
  expect(buttonBox).not.toBeNull();
  expect(orbitBox?.width).toBeCloseTo(buttonBox!.width - 2, 0);
  expect(orbitBox?.height).toBeCloseTo(buttonBox!.height - 2, 0);
  const rect = orbit.locator("rect");
  const first = await rect.evaluate(
    (el) => getComputedStyle(el).strokeDashoffset,
  );
  await expect
    .poll(() => rect.evaluate((el) => getComputedStyle(el).strokeDashoffset))
    .not.toBe(first);
  await button.click();
  await expect(
    page
      .getByRole("button", { name: "Подтвердить оплату", exact: true })
      .locator(".action-orbit"),
  ).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".action-orbit rect")).toHaveCSS(
    "animation-name",
    "none",
  );
  await page.getByRole("link", { name: "Все заявки", exact: true }).click();
  await expect(page.locator(".order-row")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  expect(
    await page
      .locator(".order-row")
      .evaluate((el) => getComputedStyle(el).backgroundImage),
  ).toContain("rgba(168, 212, 84, 0.09)");
});

test("moves progress forward, snaps rewinds, and never restarts on play", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("link", { name: "Все заявки", exact: true }).click();
  const row = page.locator(".order-row");
  const fill = () =>
    row.evaluate((el) =>
      Number.parseFloat(getComputedStyle(el).backgroundSize),
    );
  await expect.poll(fill).toBe(50);
  await page
    .getByRole("button", { name: "Следующий этап", exact: true })
    .click();
  await page.waitForTimeout(250);
  const moving = await fill();
  expect(moving).toBeGreaterThan(50);
  expect(moving).toBeLessThan(65);
  await expect.poll(fill).toBe(65);
  await page
    .getByRole("button", { name: "Воспроизвести", exact: true })
    .click();
  await page.waitForTimeout(250);
  expect(await fill()).toBe(65);
  await page.getByRole("button", { name: "Пауза", exact: true }).click();
  await page
    .getByRole("button", { name: "Следующий этап", exact: true })
    .click();
  await page.waitForTimeout(150);
  expect(await fill()).toBeGreaterThan(65);
  await page
    .getByRole("button", { name: "Предыдущий этап", exact: true })
    .click();
  expect(await fill()).toBe(65);
  await page
    .getByRole("button", { name: "Предыдущий этап", exact: true })
    .click();
  expect(await fill()).toBe(50);
  await page.getByRole("button", { name: "Сброс", exact: true }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Пауза", exact: true }).click();
  await page
    .getByRole("button", { name: "Следующий этап", exact: true })
    .click();
  expect(await fill()).toBe(0);
});

test("keeps dialog layout stable and the entire supplier row clickable", async ({
  page,
}) => {
  await page.addStyleTag({
    content: "body[data-scroll-locked] { margin-right: 15px !important; }",
  });
  const main = page.locator("main");
  const before = await main.boundingBox();
  await page
    .getByRole("button", { name: "Отменить заявку", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(300);
  expect(await main.boundingBox()).toEqual(before);
  await page
    .getByRole("button", { name: "Продолжить работу", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(await main.boundingBox()).toEqual(before);
  const row = page.locator(".item-row").first();
  const cursors = await row.evaluate((el) =>
    [el, ...el.querySelectorAll("*")].map(
      (node) => getComputedStyle(node).cursor,
    ),
  );
  expect(cursors.every((cursor) => cursor === "pointer")).toBe(true);
  await row.locator("td").nth(2).click();
  await expect(page.locator(".offers-row")).toBeVisible();
});
