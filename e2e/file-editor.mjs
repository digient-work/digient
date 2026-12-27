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
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    let disk = "\uFEFF# Title\r\nsecond\n";
    const requests = [];
    let resume;
    let signalPaused;
    const paused = new Promise(resolve => { signalPaused = resolve; });
    await page.route("**/*", async route => {
      const req = route.request();
      if (req.url().endsWith("/")) return route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' });
      if (req.url().endsWith("/api/models/edit-selection")) {
        const input = req.postDataJSON();
        requests.push(input);
        if (input.instruction === "Pause") {
          await new Promise(resolve => { resume = resolve; signalPaused(); });
        }
        return route.fulfill({ json: { text: input.action === "ask" ? "An answer" : "Hello world" } });
      }
      if (req.method() === "PUT") {
        const { original, content } = req.postDataJSON();
        if (disk !== original) return route.fulfill({ status: 409 });
        disk = content;
        return route.fulfill({ status: 200 });
      }
      return route.fulfill({ json: { content: disk, size: Buffer.byteLength(disk), truncated: false, binary: req.url().includes("report.xlsx") } });
    });
    await page.goto("http://localhost/");
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: outputFiles[0].text });
    const button = name => page.getByRole("button", { name, exact: true });
    await button("Edit").waitFor();
    assert.equal(await button("Open With").count(), 0);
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
    await button("Source").click();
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
    const header = "\uFEFF---\r\ntitle: Example\n---\r\n";
    const tail = "\r\n\r\n~~~ts\nconst x = 1;\r\n~~~\n";
    disk = header + "# Heading\n\nHello" + tail;
    await button("Switch tab").click();
    await button("Switch tab").click();
    await button("Edit").click();
    await button("Visual").click();
    const rich = page.locator(".markdown-visual .ProseMirror");
    await rich.locator("h1").waitFor();
    await button("Saved").waitFor();
    await rich.locator("p").first().click();
    await page.keyboard.press("Home");
    await page.keyboard.press("Shift+End");
    await button("Bold").click();
    await rich.locator("strong").filter({ hasText: "Hello" }).waitFor();
    await button("Undo").click();
    await button("Saved").waitFor();
    await button("Redo").click();
    await rich.locator("strong").waitFor();
    if (process.env.EDITOR_SCREENSHOTS) await page.screenshot({ path: "test-results/visual-" + width + ".png", animations: "disabled" });
    await button("Split").click();
    await page.locator(".markdown-file-preview strong").waitFor();
    await editor.press("Control+Home");
    await editor.press("ArrowDown");
    await editor.press("ArrowDown");
    await editor.press("ArrowDown");
    await editor.press("End");
    await page.keyboard.insertText(" 中文");
    await page.locator(".markdown-file-preview h1").filter({ hasText: "Heading 中文" }).waitFor();
    const panes = await page.locator(".markdown-panes > div").evaluateAll(els => els.map(el => el.getBoundingClientRect()));
    assert.equal(panes.length, 2);
    assert.ok(width === 320 ? panes[1].top >= panes[0].bottom - 1 : panes[1].left >= panes[0].right - 1);
    if (process.env.EDITOR_SCREENSHOTS) await page.screenshot({ path: "test-results/split-" + width + ".png" });
    await button("Save").click();
    await button("Saved").waitFor();
    assert.equal(disk, header + "# Heading 中文\n\n**Hello**" + tail);
    await button("Visual").click();
    await rich.locator("h1").waitFor();
    await rich.locator("h1").click();
    await page.keyboard.press("End");
    await page.keyboard.insertText("!");
    await page.keyboard.press("Control+s");
    await button("Saved").waitFor();
    assert.equal(disk, header + "# Heading 中文!\n\n**Hello**" + tail);
    await rich.locator("strong").click();
    await button("Task list").click();
    const checkbox = rich.getByRole("checkbox");
    await checkbox.check();
    await button("Save").click();
    await button("Saved").waitFor();
    assert.match(disk, /\[x\] \*\*Hello\*\*/);
    assert.ok(disk.endsWith("~~~ts\nconst x = 1;\r\n~~~\n"));
    assert.ok(await page.locator(".markdown-format-bar").evaluate(el => el.scrollWidth <= el.clientWidth));
    await button("Close").click();
    disk = "# Private header\n\n**Hello**\n";
    await button("Switch tab").click();
    await button("Switch tab").click();
    await button("Edit").click();
    await button("Visual").click();
    await rich.locator("strong").click();
    await page.keyboard.press("Home");
    await page.keyboard.press("Shift+End");
    await button("Polish").click();
    assert.equal(requests.length, 0);
    await button("Send to AI").click();
    await page.locator(".file-ai ins").waitFor();
    assert.equal(requests[0].selection, "Hello");
    assert.equal(requests[0].modelId, "editor");
    assert.ok(!JSON.stringify(requests[0]).includes("Private header"));
    if (process.env.EDITOR_SCREENSHOTS) await page.screenshot({ path: "test-results/ai-" + width + ".png" });
    await button("Reject").click();
    await button("Saved").waitFor();
    await button("Expand").click();
    await button("Send to AI").click();
    await button("Apply to draft").click();
    await rich.locator("strong").filter({ hasText: "Hello world" }).waitFor();
    assert.equal(disk, "# Private header\n\n**Hello**\n");
    await button("Undo").click();
    await button("Saved").waitFor();
    await button("Split").click();
    await editor.press("Control+Home");
    await editor.press("Shift+End");
    await button("Ask AI").click();
    await page.getByRole("textbox", { name: "What would you like to know?" }).fill("Explain");
    await button("Send to AI").click();
    await page.getByText("An answer").waitFor();
    assert.equal(await button("Apply to draft").count(), 0);
    await page.locator(".file-ai").getByRole("button", { name: "Close" }).click();
    await button("Custom edit").click();
    await page.locator(".file-ai textarea").fill("Pause");
    await button("Send to AI").click();
    await Promise.race([paused, page.waitForTimeout(5000)]);
    await button("Cancel").click();
    resume();
    await button("Custom edit").click();
    await page.locator(".file-ai textarea").fill("Shorten");
    await button("Send to AI").click();
    await button("Apply to draft").waitFor();
    await editor.press("End");
    await page.keyboard.insertText("!");
    assert.ok(await button("Apply to draft").isDisabled());
    await button("Reject").click();
    await editor.press("Control+Home");
    await editor.press("Shift+End");
    await button("Translate").click();
    await page.locator(".file-ai textarea").fill("English");
    await button("Send to AI").click();
    await button("Apply to draft").click();
    assert.equal(requests.at(-1).instruction, "English");
    await button("Save").click();
    await button("Saved").waitFor();
    assert.equal(disk, "Hello world\n\n**Hello**\n");
    await button("Close").click();
    disk = "# Title\n\nKeep original\n\nOther content\n\nTail\n";
    await button("Switch tab").click();
    await button("Switch tab").click();
    await button("Edit").click();
    await button("Visual").click();
    await rich.locator("p").first().waitFor();
    await rich.evaluate(el => {
      const paragraphs = el.querySelectorAll("p");
      getSelection().setBaseAndExtent(paragraphs[0].firstChild, 5, paragraphs[1].firstChild, 5);
    });
    await button("Polish").click();
    await button("Send to AI").click();
    await button("Apply to draft").click();
    assert.equal(requests.at(-1).selection, "original\n\nOther");
    await button("Save").click();
    await button("Saved").waitFor();
    assert.equal(disk, "# Title\n\nKeep Hello world content\n\nTail\n");
    await button("Close").click();
    disk = "const value = 1;\n";
    await button("Code").click();
    await button("Edit").click();
    await editor.locator("span").first().waitFor();
    await editor.press("Control+End");
    await page.keyboard.insertText("// test");
    await button("Save").click();
    await button("Saved").waitFor();
    assert.equal(disk, "const value = 1;\n// test");

    await button("Close").click();
    await page.evaluate(() => {
      Object.defineProperty(navigator, "platform", { value: "Win32" });
      window.calls = [];
      window.__TAURI_INTERNALS__ = {
        invoke: async (cmd, args) => {
          if (cmd === "list_apps_for_file") return args.path.endsWith(".md") ? [] : [
            { name: "Excel", path: "excel-id", isDefault: true },
            { name: "LibreOffice", path: "office-id", isDefault: false },
          ];
          window.calls.push([cmd, args]);
          return null;
        },
      };
    });
    await button("Binary").click();
    const menu = button("Open With");
    await menu.click();
    const item = name => page.getByRole("menuitem", { name, exact: true });
    await item("Excel (default)").waitFor();
    assert.ok(await button("Edit").isDisabled());
    const box = await page.getByRole("menu").boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width);
    if (process.env.EDITOR_SCREENSHOTS) await page.screenshot({ path: "test-results/menu-" + width + ".png" });
    await page.keyboard.press("Escape");
    assert.ok(await menu.evaluate(el => document.activeElement === el));
    for (const name of ["LibreOffice", "Other Application…", "Open Containing Folder", "Save As…"]) {
      await menu.click();
      await item(name).click();
    }
    await page.waitForFunction(() => window.calls.length === 4);
    const calls = await page.evaluate(() => window.calls);
    const path = "/project/report.xlsx";
    assert.deepEqual(calls.slice(0, 3), [
      ["open_path_with", { path, app: "office-id" }],
      ["open_path_with", { path, app: "" }],
      ["reveal_item_in_dir", { path }],
    ]);
    assert.equal(calls[3][0], "plugin:dialog|save");
    assert.equal(calls[3][1].options.defaultPath, "report.xlsx");
    await button("Markdown").click();
    await menu.click();
    await item("Open with default app").waitFor();
    if (process.env.EDITOR_SCREENSHOTS) await page.screenshot({ path: "test-results/menu-md-" + width + ".png", animations: "disabled" });
    assert.ok(await page.locator(".file-viewer-toolbar").evaluate(el => el.scrollWidth <= el.clientWidth));
    await menu.click();
    assert.equal(await page.getByRole("menu").count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
    console.log("File editor passed", width);
  }
} finally {
  await browser.close();
}
