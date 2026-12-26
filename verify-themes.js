/* 星夜黄昏主题验证：明暗渲染、旧主题数据兼容、记账流程 */
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const assert = require('assert');

const OUT = path.join(__dirname, '..', 'shots');
fs.mkdirSync(OUT, { recursive: true });
const URL = 'http://127.0.0.1:5173/';

function seed(theme) {
  const m = new Date();
  const p = n => String(n).padStart(2, '0');
  const ym = m.getFullYear() + '-' + p(m.getMonth() + 1);
  const d1 = ym + '-' + p(Math.max(1, m.getDate() - 2));
  const d2 = ym + '-' + p(Math.max(1, m.getDate() - 1));
  const d3 = ym + '-' + p(m.getDate());
  localStorage.setItem('ledger.db.v1', JSON.stringify({
    v: 1,
    records: [
      { id: 'a1', type: 'expense', amount: 38.5, cat: 'e_food', date: d1, note: '午饭', ts: 1 },
      { id: 'a2', type: 'expense', amount: 126, cat: 'e_shop', date: d1, note: '日用品', ts: 2 },
      { id: 'a3', type: 'expense', amount: 24, cat: 'e_traffic', date: d2, note: '打车', ts: 3 },
      { id: 'a4', type: 'income', amount: 8600, cat: 'i_salary', date: d2, note: '月薪', ts: 4 },
      { id: 'a5', type: 'expense', amount: 2680, cat: 'e_home', date: d3, note: '房租', ts: 5 },
      { id: 'a6', type: 'expense', amount: 88, cat: 'e_fun', date: d3, note: '电影票两张', ts: 6 }
    ],
    cats: {
      expense: [
        { id: 'e_food', name: '餐饮', color: '#ff9500' },
        { id: 'e_traffic', name: '交通', color: '#0a84ff' },
        { id: 'e_shop', name: '购物', color: '#af52de' },
        { id: 'e_home', name: '居住', color: '#5856d6' },
        { id: 'e_fun', name: '娱乐', color: '#ff3b30' },
        { id: 'e_other', name: '其他', color: '#8e8e93' }
      ],
      income: [
        { id: 'i_salary', name: '工资', color: '#34c759' },
        { id: 'i_other', name: '其他', color: '#8e8e93' }
      ]
    },
    budget: { total: 4000, cats: { e_food: 800, e_home: 3000 } },
    theme
  }));
}

(async () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'themes.css'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
  assert(!/kimetsu|titan|classic|themeitem|themelist/.test(css), 'CSS 仍包含旧主题或选择器');
  assert(!/kimetsu|titan|classic|openThemes|setTheme|data-act="theme/.test(app), 'JS 仍包含旧主题或切换入口');

  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless: true
  });
  const errors = [];

  async function run(scheme, oldTheme) {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
      isMobile: true, hasTouch: true, locale: 'zh-CN', colorScheme: scheme
    });
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error') errors.push(scheme + ' CONSOLE: ' + m.text()); });
    page.on('pageerror', e => errors.push(scheme + ' PAGEERROR: ' + e.message));
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.evaluate(seed, oldTheme);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(350);

    const state = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      records: JSON.parse(localStorage.getItem('ledger.db.v1')).records.length,
      themeControls: document.querySelectorAll('[data-act="theme"], [data-act="theme-set"]').length,
      bandHeight: getComputedStyle(document.querySelector('.themeband')).height,
      bandLoaded: getComputedStyle(document.querySelector('.themeband')).backgroundImage.includes('tenki-band.svg'),
      lightMeta: document.querySelector('meta[name="theme-color"]').content,
      darkMeta: document.querySelector('meta[name="theme-color"][media*="dark"]').content
    }));
    assert.strictEqual(state.theme, 'tenki');
    assert.strictEqual(state.records, 6);
    assert.strictEqual(state.themeControls, 0);
    assert.strictEqual(state.bandHeight, '82px');
    assert.strictEqual(state.bandLoaded, true);
    console.log(`migrated ${oldTheme} -> ${scheme}`, JSON.stringify(state));

    await page.screenshot({ path: path.join(OUT, `tenki-${scheme}-list.png`) });
    await page.click('[data-tab="chart"]');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT, `tenki-${scheme}-chart.png`) });
    await page.click('[data-tab="budget"]');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT, `tenki-${scheme}-budget.png`) });
    await page.click('[data-tab="me"]');
    await page.waitForTimeout(350);
    assert.strictEqual(await page.locator('[data-act="theme"]').count(), 0);
    await page.screenshot({ path: path.join(OUT, `tenki-${scheme}-me.png`) });
    await ctx.close();
  }

  await run('light', 'classic');
  await run('dark', 'titan');

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(seed, 'kimetsu');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  assert.strictEqual(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'tenki');

  await page.click('#fab');
  await page.waitForTimeout(350);
  for (const key of ['5', '2', '.', '5']) await page.click(`[data-k="${key}"]`);
  await page.fill('#rec-note', '黄昏咖啡');
  await page.screenshot({ path: path.join(OUT, 'tenki-record.png') });
  await page.click('.sheet-head [data-act="rec-save"]');
  await page.waitForTimeout(350);
  const recordState = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute('data-theme'),
    count: JSON.parse(localStorage.getItem('ledger.db.v1')).records.length,
    amount: JSON.parse(localStorage.getItem('ledger.db.v1')).records.slice(-1)[0].amount,
    sheetOpen: !!document.querySelector('.sheet')
  }));
  assert.deepStrictEqual(recordState, { theme: 'tenki', count: 7, amount: 52.5, sheetOpen: false });
  console.log('record-in-tenki', JSON.stringify(recordState));
  await page.screenshot({ path: path.join(OUT, 'tenki-after-record.png') });

  console.log('errors', errors.length ? errors.join('\n') : 'none');
  assert.strictEqual(errors.length, 0);
  await browser.close();
})().catch(err => { console.error(err); process.exit(1); });
