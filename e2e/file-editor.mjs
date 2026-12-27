import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const { outputFiles } = await build({
  entryPoints: ["e2e/file-editor.fixture.tsx"], bundle: true, write: false,
  platform: "browser", format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
});
const css = (await Promise.all(["app/globals.css", "app/settings.css", "app/native-theme.css"]
  .map(p => readFile(p, "utf8")))).join("\n").replace(/^@import[^;]*;/gm, "");
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
try {
  for (const width of [980, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 640 }, locale: "en-US", colorScheme: width === 320 ? "dark" : "light" });
    page.setDefaultTimeout(5000);
    page.on("pageerror", e => console.error(e));
    let disk = "\uFEFF# Title\r\nsecond\n";
    await page.route("**/*", route => {
      const req = route.request();
      if (req.url().endsWith("/")) return route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' });
      if (req.method() === "PUT") {
        const { original, content } = req.postDataJSON();
        if (disk !== original) return route.fulfill({ status: 409 });
        disk = content;
        return route.fulfill({ status: 200 });
      }
      return route.fulfill({ json: { content: disk, size: Buffer.byteLength(disk), truncated: false, binary: false } });
    });
    await page.goto("http://localhost/");
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: outputFiles[0].text });
    const button = name => page.getByRole("button", { name, exact: true });
    await button("Edit").click();
    const editor = page.locator(".cm-content");
    await editor.waitFor();
    await page.keyboard.press("Control+Home");
    await page.keyboard.press("End");
    await page.keyboard.press("Delete");
    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+End");
    await page.keyboard.insertText("中文");
    await page.keyboard.press("Control+z");
    assert.ok(!(await editor.innerText()).includes("中文"));
    await page.keyboard.press("Control+y");
    assert.ok((await editor.innerText()).includes("中文"));
    await button("Preview").click();
    await page.locator(".markdown-file-preview").getByText("中文").waitFor();
    await button("Edit").click();
    await button("Switch tab").click();
    await button("Switch tab").click();
    await editor.waitFor();
    assert.ok((await editor.innerText()).includes("中文"));
    await editor.press("Control+s");
    await button("Saved").waitFor();
    assert.equal(disk, "\uFEFF# Title\r\nsecond\n中文");
    assert.ok(await page.locator(".workspace-editor .file-viewer-toolbar").evaluate(el => el.scrollWidth <= el.clientWidth));
    await editor.press("End");
    await page.keyboard.insertText("draft");
    disk = "external";
    await button("Save").click();
    await page.getByRole("alert").waitFor();
    assert.equal(disk, "external");
    page.once("dialog", dialog => dialog.dismiss());
    await button("Close").click();
    assert.ok((await editor.innerText()).includes("draft"));
    page.once("dialog", dialog => dialog.accept());
    await button("Close").click();
    await page.getByText("external", { exact: true }).first().waitFor();
    disk = "const value = 1;\n";
    await button("Code").click();
    await button("Edit").click();
    await editor.locator("span").first().waitFor();
    await editor.press("Control+End");
    await page.keyboard.insertText("// test");
    await button("Save").click();
    await button("Saved").waitFor();
    assert.equal(disk, "const value = 1;\n// test");
    await page.close();
    console.log("File editor passed", width);
  }
} finally {
  await browser.close();
}
