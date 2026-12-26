/* 校验 CSV 生成与 JSON 导入导出逻辑（纯数据层，不需要浏览器） */
const fs = require('fs');
const path = require('path');

// 复刻 app.js 里的 CSV 生成规则
function csvText(recs, catById) {
  const rows = [['日期', '类型', '分类', '金额', '备注']];
  recs.slice().sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : (a.ts || 0) - (b.ts || 0)))
    .forEach(r => {
      rows.push([r.date, r.type === 'expense' ? '支出' : '收入', catById(r.cat).name, r.amount.toFixed(2), r.note || '']);
    });
  return '\ufeff' + rows.map(row => row.map(cell => {
    const s = String(cell);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\r\n');
}

const cats = {
  e_food: { name: '餐饮' }, e_home: { name: '居住' }, i_salary: { name: '工资' }
};
const catById = id => cats[id] || { name: '未分类' };

const recs = [
  { id: '1', type: 'expense', amount: 38.5, cat: 'e_food', date: '2026-12-21', note: '午饭', ts: 1 },
  { id: '2', type: 'expense', amount: 2680, cat: 'e_home', date: '2026-12-23', note: '房租，含"物业费"', ts: 2 },
  { id: '3', type: 'income', amount: 8600, cat: 'i_salary', date: '2026-12-22', note: '', ts: 3 },
  { id: '4', type: 'expense', amount: 12.34, cat: 'e_unknown', date: '2026-12-22', note: '逗号,测试', ts: 4 }
];

const csv = csvText(recs, catById);
console.log('--- CSV ---');
console.log(csv);

// 断言
const lines = csv.replace('\ufeff', '').split('\r\n');
console.log('\n行数', lines.length, '(应为 5)');
console.log('含 BOM', csv.charCodeAt(0) === 0xfeff);
console.log('引号转义', lines.some(l => l.includes('""物业费""')));
console.log('逗号字段被包裹', lines.some(l => l.includes('"逗号,测试"')));
console.log('日期升序', lines[1].startsWith('2026-12-21') && lines[4].startsWith('2026-12-23'));
console.log('未知分类回退', lines.some(l => l.includes('未分类')));
console.log('金额两位小数', lines.every((l, i) => i === 0 || /,\d+\.\d{2}/.test(l)));

// JSON 往返
const db = { v: 1, records: recs, cats: { expense: [{ id: 'e_food', name: '餐饮' }], income: [] }, budget: { total: 4000, cats: {} } };
const json = JSON.stringify(db, null, 2);
const back = JSON.parse(json);
console.log('\nJSON 往返记录数', back.records.length, '金额保真', back.records[1].amount === 2680);

// 导入去重
const have = {};
back.records.forEach(r => { have[r.id] = 1; });
let add = 0;
const incoming = back.records.concat([{ id: '5', type: 'expense', amount: 9.9, cat: 'e_food', date: '2026-12-23', note: '新' }]);
incoming.forEach(r => { if (!have[r.id]) { have[r.id] = 1; add++; } });
console.log('重复导入新增', add, '(应为 1)');

// 写入文件供人工查看
const out = path.join(__dirname, '..', 'shots', 'sample.csv');
fs.writeFileSync(out, csv);
console.log('\n样例已写入', out);
