import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {checkIconThemes} from './icon-themes.mjs';

const out='test-results/appearance';await mkdir(out,{recursive:true});
await build({entryPoints:['e2e/appearance.fixture.jsx'],bundle:true,platform:'browser',format:'iife',
  outfile:out+'/preview.js',define:{'process.env':'{"NODE_ENV":"production"}'},jsx:'automatic',logLevel:'warning'});
const js=await readFile(out+'/preview.js');
const css=(await Promise.all(['app/globals.css','app/settings.css','app/native-theme.css'].map(p=>readFile(p,'utf8'))))
  .map(s=>s.replace(/^@import[^;]*;/gm,'')).join('\n');
const serve=async(req,res)=>{
  if(req.url.startsWith('/icons/catppuccin/') && /^\/icons\/catppuccin\/(latte|mocha)\/[a-z_-]+\.svg$/.test(req.url)) {
    res.setHeader('Content-Type','image/svg+xml');
    res.end(await readFile('public'+req.url));return;
  }
  // Exercise the browser's local preferences and chat background across reloads.
  if(req.url==='/api/appearance/preferences'){res.writeHead(204);res.end();return;}
  if(req.url.startsWith('/api/')){
    res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify(req.url.startsWith('/api/chat-settings')
      ?{model:null,thinkingLevel:null,instructions:'',allowedTools:[],confirmSave:false,instructionsMaxChars:8000}:{}));return;
  }
  res.setHeader('Content-Type',req.url==='/preview.js'?'text/javascript':req.url==='/style.css'?'text/css':'text/html; charset=utf-8');
  res.end(req.url==='/preview.js'?js:req.url==='/style.css'?css:
    '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><style>.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}</style></head><body><div id="root"></div><script src="/preview.js"></script></body></html>');
};
const server=createServer(serve);
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:process.env.E2E_BROWSER_CHANNEL});
try{
  const moving = ['waves','sound','fireworks','cyber','dream','snow','flight'];
  const fixed = ['rust','wasteland','steam','stars','ocean','forest','garden'];
  await checkIconThemes(browser,url,out,process.env.E2E_ICON_ARCHIVE);
  for(const theme of ['light','dark'])for(const width of [1464,1280,1024,800,640,390,320]){
    const page=await browser.newPage({viewport:{width,height:820},colorScheme:theme,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(theme=>{localStorage.setItem('pi-theme',theme);localStorage.setItem('pi-locale','en');},theme);
    await page.goto(url);await page.locator('.settings-font-section').waitFor();
    const glass=page.getByRole('switch',{name:'Frosted glass',exact:true});
    const modes=page.getByRole('radiogroup',{name:'Visual effects',exact:true});
    const radio=mode=>modes.locator('input[value="'+mode+'"]');
    const chooseEffect=mode=>radio(mode).locator('..').click();
    assert.equal(await modes.getByRole('radio').count(),15);
    for (const [label, modesInGroup] of [['Dynamic',moving],['Static',fixed]]) {
      const group = modes.getByRole('group',{name:label,exact:true});
      assert.deepEqual(await group.locator('input').evaluateAll(els=>els.map(el=>el.value)),modesInGroup);
    }
    assert.ok(await modes.evaluate(el=>el.scrollWidth<=el.clientWidth));
    const waves=radio('waves');
    const effectLayer=page.locator('.settings-dialog-surface > .visual-effect-layer');
    assert.equal(await waves.isChecked(),false);
    assert.equal(await effectLayer.count(),0);
    assert.equal(await glass.isChecked(),false);
    await glass.click();
    const surface=page.locator('.settings-dialog-surface');
    const blur=()=>surface.evaluate(el=>getComputedStyle(el,'::before').backdropFilter);
    assert.match(await blur(),/blur\(/);
    await chooseEffect('waves');
    await effectLayer.waitFor();
    assert.equal(await effectLayer.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
    if(width===1280 || width===320) {
      await page.reload();
      await glass.waitFor();
      assert.equal(await glass.isChecked(),true);
      assert.match(await blur(),/blur\(/);
      assert.equal(await waves.isChecked(),true);
      await page.screenshot({path:out+'/waves-glass-'+theme+'-'+width+'.png'});
    }
    await glass.click();
    assert.equal(await blur(),'none');
    assert.equal(await page.locator('html').getAttribute('data-frosted-glass'),null);
    if(width===1280 || width===320) {
      await page.screenshot({path:out+'/waves-'+theme+'-'+width+'.png'});
      const pixels=()=>effectLayer.evaluate(el=>el.toDataURL());
      const shell=page.locator('.app-shell > .visual-effect-layer');
      const paused=await shell.evaluate(el=>el.toDataURL());
      const still=await pixels();
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      assert.ok(await pixels()===still,'Reduced motion keeps the waves still');
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.waitForFunction(before=>document.querySelector('.settings-dialog-surface > .visual-effect-layer').toDataURL()!==before,still);
      assert.ok(await shell.evaluate(el=>el.toDataURL())===paused);
      await page.emulateMedia({reducedMotion:'reduce'});
    }
    for(const mode of [...moving.slice(1),...fixed]) {
      await chooseEffect(mode);
      assert.equal(await modes.locator('input:checked').count(),1);
      assert.equal(await page.locator('html').getAttribute('data-visual-effect'),mode);
      assert.equal(await page.evaluate(()=>localStorage.getItem('pi-iridescent-waves')),mode);
      if(width===1280 || width===320) {
        await page.screenshot({path:out+'/'+mode+'-'+theme+'-'+width+'.png'});
        const still = await effectLayer.evaluate(el=>el.toDataURL());
        await page.waitForTimeout(100);
        assert.ok(await effectLayer.evaluate(el=>el.toDataURL())===still, mode+' reduced motion');
        await page.emulateMedia({reducedMotion:'no-preference'});
        const changed=await effectLayer.evaluate(async el=>{
          const initial=el.toDataURL();
          await new Promise(resolve=>setTimeout(resolve,200));
          return el.toDataURL()!==initial;
        });
        assert.equal(changed,moving.includes(mode),mode+' motion');
        await page.emulateMedia({reducedMotion:'reduce'});
      }
    }
    await chooseEffect('off');
    assert.equal(await effectLayer.count(),0);
    assert.equal(await page.locator('html').getAttribute('data-visual-effect'),null);
    // Chat backgrounds never change the shared window or settings canvas.
    const group=page.locator('.chat-bg-settings');
    const choose=mode=>group.locator('input[value="'+mode+'"]').locator('..').click();
    const preview=group.locator('.chat-bg-preview');
    assert.equal(await group.getByRole('radio').count(),4);
    await choose('solid');
    await group.locator('input[type=color]').fill('#ff5500');
    assert.match(await preview.evaluate(el=>getComputedStyle(el).backgroundImage),/255, 85, 0/);
    await choose('gradient');
    await group.locator('input[type=range]').first().press('ArrowRight');
    assert.match(await preview.evaluate(el=>getComputedStyle(el).backgroundImage),/136deg/);
    assert.equal(await group.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
    if(width===1280||width===320) {
      await group.screenshot({path:`${out}/gradient-${theme}-${width}.png`});
      await page.reload();await preview.waitFor();
      assert.match(await preview.evaluate(el=>getComputedStyle(el).backgroundImage),/136deg/);
      const pick=page.waitForEvent('filechooser');
      await choose('image');
      await (await pick).setFiles(`${out}/gradient-${theme}-${width}.png`);
      await page.waitForFunction(()=>document.querySelector('.chat-bg-preview')?.style.background.includes('data:image/'));
      await page.reload();await preview.waitFor();
      assert.ok(await preview.evaluate(el=>el.style.background.includes('data:image/')));
      await group.getByRole('button',{name:'Reset'}).click();
    } else await choose('default');
    assert.equal(await preview.count(),0);
    assert.equal(await page.locator('html').getAttribute('data-background'),null,'No background attribute is set');
    const canvas=await page.locator('.settings-dialog-surface').evaluate(el=>{const cs=getComputedStyle(el);return {image:cs.backgroundImage,color:cs.backgroundColor};});
    assert.equal(canvas.image,'none','The canvas must be a flat colour, not a gradient');
    const [r,g,b]=canvas.color.match(/\d+(\.\d+)?/g).map(Number);
    assert.ok(Math.max(r,g,b)-Math.min(r,g,b)<=3,`The canvas must be neutral, got ${canvas.color}`);
    await page.getByRole('radio',{name:theme==='light'?'Dark':'Light',exact:true}).locator('..').click();
    await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme==='light'?'dark':'light');
    await page.getByRole('radio',{name:theme==='light'?'Light':'Dark',exact:true}).locator('..').click();
    await page.screenshot({path:`${out}/${theme}-${width}.png`});
    const palette = page.locator('.theme-palette');
    assert.ok(await palette.evaluate(el => el.scrollWidth <= el.clientWidth));
    if (theme === 'light' && (width === 1280 || width === 320)) {
      const color = palette.locator('input[type=color]');
      const sliders = palette.locator('input[type=range]');
      const selectMode = mode => page.locator('input[name=theme][value='+mode+']').locator('..').click();
      await color.fill('#008877');
      await sliders.first().fill('35');
      await sliders.last().fill('72');
      await selectMode('dark');
      assert.equal(await color.inputValue(), '#808080');
      await color.fill('#9955ee');
      await selectMode('auto');
      assert.equal(await color.inputValue(), '#008877');
      await page.emulateMedia({colorScheme:'dark'});
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
      assert.equal(await color.inputValue(), '#9955ee');
      await palette.getByRole('button').click();
      assert.equal(await page.locator('html').getAttribute('data-tinted'), null);
      await page.emulateMedia({colorScheme:'light'});
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
      assert.equal(await sliders.first().inputValue(), '35');
      await page.reload();
      assert.equal(await sliders.last().inputValue(), '72');
      assert.match(await page.locator('.settings-dialog-main').evaluate(el=>getComputedStyle(el).backgroundImage), /linear-gradient/);
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.equal(await page.locator('.settings-theme-options').evaluate(el=>el.scrollWidth<=el.clientWidth),true,'Mode labels must fit without clipping');
    assert.deepEqual(errors,[]);await page.close();
  }
  const zh=await browser.newPage({viewport:{width:1280,height:820},locale:'zh-CN',reducedMotion:'reduce'});
  await zh.addInitScript(()=>{
    localStorage.setItem('pi-locale','zh-CN');
    localStorage.setItem('pi-theme','dark');
    if (!localStorage.getItem('pi-iridescent-waves')) localStorage.setItem('pi-iridescent-waves','true');
  });
  await zh.goto(url);
  const options=zh.getByRole('radiogroup',{name:'幻彩效果'});
  await options.waitFor();
  assert.deepEqual(await options.locator('label').allTextContents(),['关闭','波浪','音波','烟花','赛博','梦境','冬雪','翱翔','铁锈','废土','蒸汽','星空','海洋','森林','庭院']);
  assert.ok(await options.getByRole('radio',{name:'波浪'}).isChecked());
  for (const mode of [...moving.slice(1),...fixed,'waves']) {
    await options.locator('input[value="'+mode+'"]').locator('..').click();
    await zh.reload();
    await options.waitFor();
    assert.equal(await options.locator('input:checked').inputValue(),mode);
    await zh.screenshot({path:out+'/'+mode+'-zh.png'});
  }
  await zh.close();
  await writeFile(out+'/results.json',JSON.stringify({themes:['light','dark'],widths:[1464,1280,1024,800,640,390,320]},null,2));
  console.log('PASS: chat backgrounds, image import, restore, neutral settings, light/dark, desktop and narrow widths');
}finally{await browser.close();await new Promise(r=>server.close(r));}
