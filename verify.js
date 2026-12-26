/* 用本机 Edge 无头渲染，模拟 iPhone 尺寸做交互验证 */
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const OUT = path.join(__dirname, '..', 'shots');
fs.mkdirSync(OUT, { recursive: true });
const URL = 'http://127.0.0.1:5173/';

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless: true
  });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    colorScheme: 'light'
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));

  await page.goto(URL, { waitUntil: 'networkidle' });

  // 注入一些测试数据
  await page.evaluate(() => {
    const m = new Date();
    const p = n => String(n).padStart(2, '0');
    const ym = m.getFullYear() + '-' + p(m.getMonth() + 1);
    const d1 = ym + '-' + p(Math.max(1, m.getDate() - 2));
    const d2 = ym + '-' + p(Math.max(1, m.getDate() - 1));
    const d3 = ym + '-' + p(m.getDate());
    const db = {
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
      budget: { total: 4000, cats: { e_food: 800, e_home: 3000 } }
    };
    localStorage.setItem('ledger.db.v1', JSON.stringify(db));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(300);

  const shot = async n => { await page.screenshot({ path: path.join(OUT, n + '.png') }); console.log('shot', n); };

  await shot('01-list');

  // 记一笔
  await page.click('#fab');
  await page.waitForTimeout(350);
  await shot('02-sheet-empty');
  await page.click('[data-k="6"]');
  await page.click('[data-k="8"]');
  await page.click('[data-k="."]');
  await page.click('[data-k="5"]');
  await page.click('[data-act="rec-cat"][data-id="e_food"]');
  await page.fill('#rec-note', '咖啡和蛋糕');
  await page.waitForTimeout(200);
  await shot('03-sheet-filled');
  await page.click('[data-act="rec-save"]');
  await page.waitForTimeout(400);
  await shot('04-after-save');

  // 编辑已有记录
  await page.click('.row[data-act="edit"]');
  await page.waitForTimeout(350);
  await shot('04b-edit');
  await page.click('[data-k="clear"]');
  await page.click('[data-k="1"]');
  await page.click('[data-k="2"]');
  await page.click('[data-act="rec-type"][data-v="income"]');
  await page.waitForTimeout(150);
  await shot('04c-edit-income');
  await page.click('[data-act="rec-type"][data-v="expense"]');
  await page.click('[data-act="rec-save"]');
  await page.waitForTimeout(350);

  // 图表
  await page.click('[data-tab="chart"]');
  await page.waitForTimeout(400);
  await shot('05-chart');

  // 预算
  await page.click('[data-tab="budget"]');
  await page.waitForTimeout(400);
  await shot('06-budget');
  await page.evaluate(() => window.scrollTo(0, 99999));
  await page.waitForTimeout(250);
  await shot('07-budget-bottom');

  // 我的
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click('[data-tab="me"]');
  await page.waitForTimeout(400);
  await shot('08-me');

  // 分类管理
  await page.click('[data-act="cats"]');
  await page.waitForTimeout(350);
  await shot('09-cats');
  await page.click('[data-act="cat-new"]');
  await page.waitForTimeout(300);
  await page.fill('#cat-name', '宠物');
  await page.click('[data-act="cat-color"][data-v="#34c759"]');
  await page.waitForTimeout(150);
  await shot('09b-cat-new');
  await page.click('[data-act="cat-save"]');
  await page.waitForTimeout(350);
  await shot('09c-cats-after');
  await page.click('.sheet-head [data-act="close"]');
  await page.waitForTimeout(250);

  // 深色模式
  const dark = await ctx.newPage();
  await dark.emulateMedia({ colorScheme: 'dark' });
  await dark.goto(URL, { waitUntil: 'networkidle' });
  await dark.waitForTimeout(400);
  await dark.screenshot({ path: path.join(OUT, '10-dark.png') });
  console.log('shot 10-dark');
  await dark.click('[data-tab="chart"]');
  await dark.waitForTimeout(400);
  await dark.screenshot({ path: path.join(OUT, '11-dark-chart.png') });
  console.log('shot 11-dark-chart');

  // 校验数据与导出
  const check = await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('ledger.db.v1'));
    const recs = db.records.filter(r => r.date.slice(0, 7) === new Date().toISOString().slice(0, 7));
    const exp = recs.filter(r => r.type === 'expense').reduce((a, r) => a + Math.round(r.amount * 100), 0);
    return { count: db.records.length, monthCount: recs.length, expenseCents: exp, budget: db.budget.total };
  });
  console.log('data', JSON.stringify(check));

  console.log('errors', errors.length ? JSON.stringify(errors) : 'none');
  await browser.close();
})();
