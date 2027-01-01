import assert from "node:assert/strict";
import JSZip from "jszip";

export async function checkIconThemes(browser, url, out, realArchive) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, reducedMotion: "reduce", locale: "zh-CN" });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem("pi-locale", "zh-CN");
    localStorage.setItem("pi-theme", "dark");
  });
  await page.goto(url);
  const group = page.locator(".icon-theme-settings");
  const reset = group.getByRole("button", { name: "恢复默认", exact: true });
  const upload = group.locator("input[accept]");
  const style = page.locator("style[data-icon-theme]");
  const current = group.locator(".icon-theme-preview [data-ui-icon=edit-copy]");
  const native = () => current.evaluate(el => getComputedStyle(el.firstElementChild).display !== "none");
  const wait = async () => {
    await group.locator('.icon-theme-actions button:enabled').first().waitFor();
    const error = await group.locator('[role=alert]').allTextContents();
    assert.deepEqual(error, []);
  };
  try {
    await wait();
    assert.ok(await native());
    const zip = new JSZip();
    zip.file("Test/index.theme", "[Icon Theme]\nName=Test\nDirectories=16/actions\n[16/actions]\nSize=16");
    zip.file("Test/16/actions/edit-copy.svg", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle fill="red" cx="8" cy="8" r="7"/></svg>');
    zip.file("Test/16/actions/mail-send.svg", '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const buffer = await zip.generateAsync({type:"nodebuffer", compression:"DEFLATE"});
    await upload.setInputFiles({ name:"icons.zip", mimeType:"application/zip", buffer });
    await wait();
    assert.equal(await native(), false);
    assert.equal(await group.locator("[data-ui-icon=mail-send] path").isVisible(), true);
    await reset.click();
    await wait();
    assert.ok(await native());
    if (realArchive) {
      await upload.setInputFiles(realArchive);
      await wait();
    } else {
      await group.getByRole("combobox").last().click();
      await page.getByRole("option",{name:"Test"}).click();
    }
    await style.waitFor({state:"attached"});
    console.log("Icon import", await style.getAttribute("data-icon-theme"), await group.locator(".icon-theme-preview").innerText());
    assert.equal(await native(), false);
    await group.screenshot({path:out+"/icons-dark.png"});
    await page.reload();
    await wait();
    assert.equal(await native(), false);
    const light=group.getByRole("combobox").first();
    await light.click();
    await page.getByRole("option").last().click();
    await wait();
    await page.locator('input[name=theme][value=light]').locator("..").click();
    await page.waitForFunction(()=>document.documentElement.dataset.theme==="light");
    assert.equal(await native(), false);
    await page.setViewportSize({width:320,height:820});
    await group.screenshot({path:out+"/icons-light-320.png"});
    assert.ok(await group.evaluate(el=>el.scrollWidth<=el.clientWidth));
    await reset.click();
    await wait();
    assert.equal(await style.count(),0);
    assert.ok(await native());
    assert.deepEqual(await group.getByRole("combobox").allTextContents(),["内置图标","内置图标"]);
    assert.ok(await group.locator(".icon-theme-item").count());
    await group.locator(".icon-theme-item").first().getByRole("button").click();
    await group.locator(".icon-theme-item").first().getByRole("button").last().click();
    await wait();
    assert.equal(await group.locator(".icon-theme-item").count(),realArchive ? 1 : 0);
    assert.deepEqual(errors, []);
    console.log("PASS: import, fallback, persistence, switching, reset and deletion");
  } finally {
    await page.close();
  }
}
