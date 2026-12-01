import { connect } from '../lib.mjs';
import fs from 'fs';
import assert from 'assert';
const TAG = process.env.TAG || 'run';
const OUT = `out-${TAG}`;
fs.mkdirSync(`${OUT}/shots`, { recursive: true }); fs.mkdirSync(`${OUT}/frames`, { recursive: true });
let d, grabbing = false, n = 0, shotN = 0, t0 = 0;
const rid = k => `//*[contains(@resource-id,"${k}")]`;
const txt = t => `android=new UiSelector().text("${t}")`;
const desc = t => `android=new UiSelector().description("${t}")`;
const descC = t => `android=new UiSelector().descriptionContains("${t}")`;
async function grab() { while (grabbing) { try { const b = await d.takeScreenshot(); fs.writeFileSync(`${OUT}/frames/f${String(n++).padStart(5, '0')}.png`, Buffer.from(b, 'base64')); fs.appendFileSync(`${OUT}/frames/times.txt`, `${n - 1} ${Date.now() - t0}\n`); } catch (e) {} } }
async function shot(name) { const b = await d.takeScreenshot(); fs.writeFileSync(`${OUT}/shots/${String(++shotN).padStart(2, '0')}-${name}.png`, Buffer.from(b, 'base64')); }
const there = async (sel, ms = 8000) => { const e = await d.$(sel); try { await e.waitForExist({ timeout: ms }); return true; } catch { return false; } };
const url = async u => { await (await d.$(rid('ADDRESSBAR_URL_BOX'))).click(); await d.pause(1200); const box = await d.$(rid('ADDRESSBAR_SEARCH_BOX')); await box.setValue(u); await d.pause(500); await d.pressKeyCode(66); await d.pause(5000); };
const dump = async l => { const x = await d.getPageSource(); fs.appendFileSync(`${OUT}/ui.txt`, `--- ${l}\n` + [...x.matchAll(/(?:text|content-desc)="([^"]+)"/g)].map(m => m[1].slice(0, 70)).join('\n') + '\n'); };

describe('Firefox for Android 161.0 (official arm64 release) on Spawndroid, Android 15', function () {
  before(async () => { d = await connect(); t0 = Date.now(); grabbing = true; grab(); });
  after(async () => { grabbing = false; await d.pause(1500); });
  afterEach(async function () { try { await shot(this.currentTest.title.replace(/\W+/g, '-').slice(0, 40)); } catch {} });

  it('launches and shows the welcome screen', async () => {
    if ((await d.getCurrentPackage()) !== 'org.mozilla.firefox') await d.activateApp('org.mozilla.firefox');
    assert(await there(txt('Welcome to Firefox'), 20000), 'welcome title');
    assert(await there(txt('Continue')), 'continue button');
  });
  it('continue asks to set Firefox as default browser', async () => {
    await (await d.$(txt('Continue'))).click();
    assert(await there(txt('Set Firefox as your default browser app?'), 15000), 'role prompt');
    await dump('role-prompt');
  });
  it('declining the default-browser prompt moves on', async () => {
    await (await d.$('id=android:id/button2')).click();
    assert(await there(txt('Not now'), 10000), 'second default-browser screen');
    await (await d.$(txt('Not now'))).click();
  });
  it('home screen has wordmark, search bar and zero tabs', async () => {
    assert(await there(rid('homepage.wordmark.text'), 15000), 'wordmark');
    assert(await there(rid('ADDRESSBAR_URL_BOX')), 'address bar');
    assert(await there(descC('Tabs Open: 0')), 'tab counter shows 0');
    await dump('home');
  });
  it('loads https://example.com', async () => {
    await url('example.com');
    assert(await there(txt('Example Domain'), 15000), 'page title in webview');
  });
  it('shows a secure-site indicator for https', async () => {
    assert(await there(rid('browser.toolbar.site.info.secure')), 'secure site info button');
  });
  it('tab counter shows one open tab', async () => {
    assert(await there(descC('Tabs Open: 1')), 'one tab');
  });
  it('opens a second tab with the New tab button', async () => {
    await (await d.$(desc('New tab'))).click();
    assert(await there(rid('homepage.wordmark.text'), 10000), 'new tab home');
    await url('example.org');
    assert(await there(descC('Tabs Open: 2'), 10000), 'two tabs');
  });
  it('opens the tab tray', async () => {
    await (await d.$(rid('ADDRESSBAR_TABS_COUNTER'))).click();
    await d.pause(2000);
    await dump('tab-tray');
    const x = await d.getPageSource();
    assert(/Example Domain/.test(x), 'tab tray lists the example tabs');
  });
  it('back from tab tray returns to a page', async () => {
    await d.back(); await d.pause(1500);
    assert(await there(txt('Example Domain'), 10000), 'page visible');
  });
  it('opens the main menu on a page', async () => {
    await (await d.$(desc('More options'))).click();
    await d.pause(2000);
    await dump('menu');
    const x = await d.getPageSource();
    assert(/Find in page/.test(x) && /Bookmark page/.test(x), 'menu lists Find in page and Bookmark page');
    await d.back(); await d.pause(1000);
  });
  it('opens Settings from the home-screen menu', async () => {
    await (await d.$(desc('New tab'))).click();
    assert(await there(rid('homepage.wordmark.text'), 10000), 'new tab home');
    await (await d.$(desc('More options'))).click();
    await d.pause(2000);
    await (await d.$(txt('Settings'))).click();
    await d.pause(2500);
    await dump('settings');
    const x = await d.getPageSource();
    assert(/Settings/.test(x) && /Search/.test(x), 'settings screen lists Search');
  });
  it('returns from Settings to the browser', async () => {
    await d.back(); await d.pause(1500);
    assert(await there(rid('ADDRESSBAR_URL_BOX'), 10000), 'browser toolbar is back');
  });
  it('navigates to a third site in the same tab and the address bar follows', async () => {
    await url('example.net');
    assert(await there(txt('Example Domain'), 15000), 'page title in webview');
    assert(await there(descC('Tabs Open: 3'), 5000), 'three tabs: the new page opened beside the two existing ones');
    const shown = await (await d.$(rid('ADDRESSBAR_URL_BOX'))).getAttribute('content-desc');
    assert(/example\.net/.test(shown), 'address bar shows example.net, got: ' + shown);
  });
  it('app is still in the foreground and did not crash', async () => {
    assert.strictEqual(await d.getCurrentPackage(), 'org.mozilla.firefox');
  });
});
