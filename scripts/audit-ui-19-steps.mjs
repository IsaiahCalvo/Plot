// UI audit 19's desk steps, run by scripts/audit-ui-19-look.mjs.
export default async function steps({ page, check, shot, wait, tab, narrow }) {
  await shot("d00-desk");
  if (narrow) return;
  await tab("N1");
  await shot("d01-n01");
  await page.locator(".dock-caret").first().click();
  await wait(400);
  await shot("d02-dock-menu");
  await page.keyboard.press("Escape");
  await page.locator(".dock-grp button").first().hover();
  await wait(700);
  await shot("d03-dock-hover");
  await page.keyboard.press("Tab");
  await wait(200);
  await shot("d04-focus");
}
