/* 豪德记账 - 应用逻辑（数据仅存本机 localStorage） */
(function () {
  'use strict';

  var KEY = 'ledger.db.v1';
  var COLORS = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7be', '#0a84ff', '#5856d6', '#af52de'];
  var WEEK = '日一二三四五六';

  /* ---------------- 数据层 ---------------- */

  function defaultDb() {
    return {
      v: 1,
      records: [],
      cats: {
        expense: [
          { id: 'e_food', name: '餐饮', color: '#ff9500' },
          { id: 'e_traffic', name: '交通', color: '#0a84ff' },
          { id: 'e_shop', name: '购物', color: '#af52de' },
          { id: 'e_home', name: '居住', color: '#5856d6' },
          { id: 'e_fun', name: '娱乐', color: '#ff3b30' },
          { id: 'e_med', name: '医疗', color: '#00c7be' },
          { id: 'e_study', name: '学习', color: '#ffcc00' },
          { id: 'e_gift', name: '人情', color: '#ff9500' },
          { id: 'e_comm', name: '通讯', color: '#0a84ff' },
          { id: 'e_other', name: '其他', color: '#8e8e93' }
        ],
        income: [
          { id: 'i_salary', name: '工资', color: '#34c759' },
          { id: 'i_part', name: '兼职', color: '#00c7be' },
          { id: 'i_invest', name: '理财', color: '#0a84ff' },
          { id: 'i_gift', name: '红包', color: '#ff3b30' },
          { id: 'i_refund', name: '报销', color: '#ff9500' },
          { id: 'i_other', name: '其他', color: '#8e8e93' }
        ]
      },
      budget: { total: 0, cats: {} },
      theme: 'tenki'
    };
  }

  var db = load();

  function load() {
    var def = defaultDb();
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return def;
      var d = JSON.parse(raw);
      if (!d || !Array.isArray(d.records) || !d.cats) return def;
      if (!Array.isArray(d.cats.expense) || !Array.isArray(d.cats.income)) return def;
      if (!d.budget || typeof d.budget !== 'object') d.budget = { total: 0, cats: {} };
      if (!d.budget.cats) d.budget.cats = {};
      d.theme = 'tenki';
      d.records = d.records.filter(function (r) {
        return r && (r.type === 'expense' || r.type === 'income') &&
          isFinite(r.amount) && r.amount > 0 && /^\d{4}-\d{2}-\d{2}$/.test(r.date || '');
      });
      return d;
    } catch (e) {
      return def;
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
      return true;
    } catch (e) {
      toast('存储失败，可能是空间已满');
      return false;
    }
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', 'tenki');
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) {
      var dark = (metas[i].getAttribute('media') || '').indexOf('dark') >= 0;
      metas[i].setAttribute('content', dark ? '#11152b' : '#eee7f5');
    }
  }

  /* ---------------- 工具 ---------------- */

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return ymd(new Date()); }
  function curMonth() { return today().slice(0, 7); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function shiftMonth(m, delta) {
    var p = m.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1 + delta, 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1);
  }
  function monthLabel(m) {
    var p = m.split('-');
    return p[0] + '年' + Number(p[1]) + '月';
  }
  function daysInMonth(m) {
    var p = m.split('-');
    return new Date(Number(p[0]), Number(p[1]), 0).getDate();
  }
  function dayLabel(date) {
    var p = date.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var base = Number(p[1]) + '月' + Number(p[2]) + '日 周' + WEEK[d.getDay()];
    if (date === today()) return '今天 · ' + base;
    var y = new Date();
    y.setDate(y.getDate() - 1);
    if (date === ymd(y)) return '昨天 · ' + base;
    return base;
  }

  function cents(n) { return Math.round((Number(n) || 0) * 100); }
  function fmt(c) {
    var neg = c < 0;
    c = Math.abs(Math.round(c));
    var s = (c / 100).toFixed(2);
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + parts.join('.');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function catById(id) {
    var all = db.cats.expense.concat(db.cats.income);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return { id: id, name: '未分类', color: '#8e8e93' };
  }
  function monthRecords(m) {
    return db.records.filter(function (r) { return r.date.slice(0, 7) === m; });
  }
  function sumCents(list, type) {
    var t = 0;
    for (var i = 0; i < list.length; i++) if (list[i].type === type) t += cents(list[i].amount);
    return t;
  }
  function byCat(list, type) {
    var map = {};
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r.type !== type) continue;
      map[r.cat] = (map[r.cat] || 0) + cents(r.amount);
    }
    return Object.keys(map).map(function (k) {
      var c = catById(k);
      return { id: k, name: c.name, color: c.color, cents: map[k] };
    }).sort(function (a, b) { return b.cents - a.cents; });
  }

  function barClass(used, limit) {
    if (!limit) return '';
    var p = used / limit;
    return p >= 1 ? 'over' : p >= 0.8 ? 'warn' : 'ok';
  }
  function pct(used, limit) {
    if (!limit) return 0;
    return Math.max(0, Math.min(100, used / limit * 100));
  }

  /* ---------------- 界面状态 ---------------- */

  var tab = 'list';
  var month = curMonth();
  var chartType = 'expense';
  var sheet = null;

  var $view = document.getElementById('view');
  var $sheetRoot = document.getElementById('sheet-root');
  var $toast = document.getElementById('toast');

  function toast(msg) {
    $toast.textContent = msg;
    $toast.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { $toast.classList.remove('show'); }, 2200);
  }

  /* ---------------- 渲染：主体 ---------------- */

  function render() {
    var tabs = document.querySelectorAll('#tabbar .tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('on', tabs[i].getAttribute('data-tab') === tab);
    }
    var html = '';
    if (tab === 'list') html = viewList();
    else if (tab === 'chart') html = viewChart();
    else if (tab === 'budget') html = viewBudget();
    else html = viewMe();
    $view.innerHTML = html;
  }

  function topbar(withMonth, title) {
    var band = '<div class="themeband"></div>';
    if (!withMonth) return '<div class="topbar"><h1>' + esc(title) + '</h1></div>' + band;
    var nextDisabled = month >= curMonth() ? ' disabled' : '';
    return (
      '<div class="topbar">' +
      '<div class="monthnav">' +
      '<button data-act="m-prev" aria-label="上个月"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<span>' + monthLabel(month) + '</span>' +
      '<button data-act="m-next"' + nextDisabled + ' aria-label="下个月"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>' +
      '</div>' +
      '<button class="ghost" data-act="m-now">回到本月</button>' +
      '</div>' + band
    );
  }

  function budgetCard() {
    var total = cents(db.budget.total);
    if (!total) return '';
    var used = sumCents(monthRecords(month), 'expense');
    var left = total - used;
    var cls = barClass(used, total);
    var alert = '';
    if (used > total) {
      alert = '<div class="alert over">本月已超支 ¥' + fmt(used - total) + '</div>';
    } else if (used >= total * 0.8) {
      alert = '<div class="alert">预算已用 ' + Math.round(used / total * 100) + '%，注意节奏</div>';
    }
    var tip = '';
    if (month === curMonth() && left > 0) {
      var d = new Date();
      var leftDays = daysInMonth(month) - d.getDate() + 1;
      tip = '<span>日均可用 ¥' + fmt(Math.floor(left / leftDays)) + '</span>';
    }
    return (
      '<div class="card">' +
      '<div class="card-title"><span>本月预算</span><button class="link" data-act="go-budget">调整</button></div>' +
      '<div class="bar ' + cls + '"><i style="width:' + pct(used, total).toFixed(1) + '%"></i></div>' +
      '<div class="budget-line"><span>已用 ¥' + fmt(used) + ' / ¥' + fmt(total) + '</span>' +
      '<span>' + (left >= 0 ? '剩余 ¥' + fmt(left) : '超支 ¥' + fmt(-left)) + '</span></div>' +
      (tip ? '<div class="budget-line" style="margin-top:4px">' + tip + '</div>' : '') +
      alert +
      '</div>'
    );
  }

  function viewList() {
    var recs = monthRecords(month).sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (b.ts || 0) - (a.ts || 0);
    });
    var exp = sumCents(recs, 'expense');
    var inc = sumCents(recs, 'income');
    var html = topbar(true) + '<div class="wrap">';
    html +=
      '<div class="card hero"><div class="summary">' +
      '<div><div class="k">支出</div><div class="v exp">¥' + fmt(exp) + '</div></div>' +
      '<div><div class="k">收入</div><div class="v inc">¥' + fmt(inc) + '</div></div>' +
      '<div><div class="k">结余</div><div class="v">¥' + fmt(inc - exp) + '</div></div>' +
      '</div></div>';
    html += budgetCard();

    if (!recs.length) {
      html += '<div class="empty"><div class="big">¥</div>本月还没有记录<br>点下方加号记第一笔</div>';
    } else {
      var groups = [];
      var map = {};
      recs.forEach(function (r) {
        if (!map[r.date]) { map[r.date] = { date: r.date, items: [], exp: 0, inc: 0 }; groups.push(map[r.date]); }
        map[r.date].items.push(r);
        if (r.type === 'expense') map[r.date].exp += cents(r.amount);
        else map[r.date].inc += cents(r.amount);
      });
      groups.forEach(function (g) {
        var tot = [];
        if (g.exp) tot.push('支 ¥' + fmt(g.exp));
        if (g.inc) tot.push('收 ¥' + fmt(g.inc));
        html += '<div class="daygroup"><div class="dayhead"><b>' + dayLabel(g.date) + '</b><span>' + tot.join('　') + '</span></div><div class="rows">';
        g.items.forEach(function (r) {
          var c = catById(r.cat);
          html +=
            '<button class="row" data-act="edit" data-id="' + esc(r.id) + '">' +
            '<span class="avatar" style="background:' + esc(c.color) + '">' + esc(c.name.charAt(0)) + '</span>' +
            '<span class="main"><div class="t">' + esc(c.name) + '</div>' +
            (r.note ? '<div class="s">' + esc(r.note) + '</div>' : '') + '</span>' +
            '<span class="amt ' + (r.type === 'expense' ? 'exp' : 'inc') + '">' +
            (r.type === 'expense' ? '-' : '+') + fmt(cents(r.amount)) + '</span></button>';
        });
        html += '</div></div>';
      });
    }
    return html + '</div>';
  }

  function donut(items, total) {
    var R = 46, C = 2 * Math.PI * R, off = 0;
    var segs = '';
    items.forEach(function (it) {
      var len = total ? it.cents / total * C : 0;
      segs += '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="' + esc(it.color) +
        '" stroke-width="20" stroke-dasharray="' + len.toFixed(2) + ' ' + (C - len).toFixed(2) +
        '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 60 60)"/>';
      off += len;
    });
    var label = '¥' + fmt(total);
    var fs = label.length > 9 ? 11 : label.length > 7 ? 13 : 16;
    return '<svg width="128" height="128" viewBox="0 0 120 120">' +
      '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="var(--fill)" stroke-width="20"/>' +
      segs +
      '<text x="60" y="54" text-anchor="middle" class="donut-center">合计</text>' +
      '<text x="60" y="70" text-anchor="middle" class="donut-total" style="font-size:' + fs + 'px">¥' + fmt(total) + '</text></svg>';
  }

  function viewChart() {
    var recs = monthRecords(month);
    var total = sumCents(recs, chartType);
    var items = byCat(recs, chartType);
    var html = topbar(true) + '<div class="wrap">';

    html += '<div class="seg"><button data-act="ctype" data-v="expense"' + (chartType === 'expense' ? ' class="on"' : '') + '>支出</button>' +
      '<button data-act="ctype" data-v="income"' + (chartType === 'income' ? ' class="on"' : '') + '>收入</button></div>';

    html += '<div class="card"><div class="card-title"><span>' + (chartType === 'expense' ? '支出' : '收入') + '构成</span><span>' + recs.length + ' 笔</span></div>';
    if (!items.length) {
      html += '<div class="empty" style="padding:24px 0">本月没有' + (chartType === 'expense' ? '支出' : '收入') + '记录</div>';
    } else {
      var top = items.slice(0, 6);
      var rest = items.slice(6);
      if (rest.length) {
        var rc = 0;
        rest.forEach(function (x) { rc += x.cents; });
        top.push({ name: '其他', color: '#8e8e93', cents: rc });
      }
      html += '<div class="donut-box">' + donut(top, total) + '<div class="legend">';
      top.forEach(function (it) {
        html += '<div><span class="dot" style="background:' + esc(it.color) + '"></span>' +
          '<span class="nm">' + esc(it.name) + '</span>' +
          '<span class="pc">' + (total ? Math.round(it.cents / total * 100) : 0) + '%</span>' +
          '<span class="mn">¥' + fmt(it.cents) + '</span></div>';
      });
      html += '</div></div>';
    }
    html += '</div>';

    // 近六个月趋势
    var months = [];
    for (var i = 5; i >= 0; i--) months.push(shiftMonth(month, -i));
    var data = months.map(function (m) { return { m: m, v: sumCents(monthRecords(m), chartType) }; });
    var max = 0;
    data.forEach(function (d) { if (d.v > max) max = d.v; });
    html += '<div class="card"><div class="card-title"><span>近六个月' + (chartType === 'expense' ? '支出' : '收入') + '</span></div><div class="trend">';
    data.forEach(function (d) {
      var h = max ? Math.max(2, d.v / max * 104) : 2;
      html += '<div class="col' + (d.m === month ? ' cur' : '') + '">' +
        '<div class="val">' + (d.v ? Math.round(d.v / 100) : '') + '</div>' +
        '<div class="b' + (d.v ? '' : ' zero') + '" style="height:' + (d.v ? h.toFixed(1) : 0) + 'px"></div>' +
        '<div class="lb">' + Number(d.m.slice(5)) + '月</div></div>';
    });
    html += '</div></div>';

    if (items.length) {
      html += '<div class="card"><div class="card-title"><span>分类排行</span></div><div class="rank">';
      items.forEach(function (it) {
        html += '<div class="item"><div class="head">' +
          '<span class="avatar sm" style="background:' + esc(it.color) + '">' + esc(it.name.charAt(0)) + '</span>' +
          '<span class="nm">' + esc(it.name) + '</span>' +
          '<span class="mn">¥' + fmt(it.cents) + '</span></div>' +
          '<div class="bar"><i style="width:' + (total ? (it.cents / total * 100).toFixed(1) : 0) + '%;background:' + esc(it.color) + '"></i></div></div>';
      });
      html += '</div></div>';
    }
    return html + '</div>';
  }

  function viewBudget() {
    var recs = monthRecords(month);
    var used = sumCents(recs, 'expense');
    var total = cents(db.budget.total);
    var html = topbar(true) + '<div class="wrap">';

    html += '<div class="card"><div class="card-title"><span>月度总预算</span><span>' + monthLabel(month) + '</span></div>' +
      '<div class="field"><span class="nm">每月上限</span>' +
      '<input type="text" inputmode="decimal" data-budget="total" placeholder="未设置" value="' + (db.budget.total ? db.budget.total : '') + '"><span class="unit">元</span></div>';
    if (total) {
      var left = total - used;
      html += '<div style="margin-top:12px" class="bar ' + barClass(used, total) + '"><i style="width:' + pct(used, total).toFixed(1) + '%"></i></div>' +
        '<div class="budget-line"><span>已用 ¥' + fmt(used) + '</span><span>' + (left >= 0 ? '剩余 ¥' + fmt(left) : '超支 ¥' + fmt(-left)) + '</span></div>';
      if (used > total) html += '<div class="alert over">已超出总预算 ¥' + fmt(used - total) + '</div>';
      else if (used >= total * 0.8) html += '<div class="alert">已用 ' + Math.round(used / total * 100) + '%，接近上限</div>';
    } else {
      html += '<div class="hint">设置后，明细页会显示进度条，接近或超过上限时给出提醒。</div>';
    }
    html += '</div>';

    var spent = byCat(recs, 'expense');
    var spentMap = {};
    spent.forEach(function (s) { spentMap[s.id] = s.cents; });
    html += '<div class="card"><div class="card-title"><span>分类预算</span><span>留空表示不限</span></div>';
    db.cats.expense.forEach(function (c) {
      var b = db.budget.cats[c.id] || 0;
      var u = spentMap[c.id] || 0;
      html += '<div class="field"><span class="nm">' +
        '<span class="avatar sm" style="background:' + esc(c.color) + '">' + esc(c.name.charAt(0)) + '</span>' +
        esc(c.name) + '</span>' +
        '<input type="text" inputmode="decimal" data-budget="' + esc(c.id) + '" placeholder="不限" value="' + (b ? b : '') + '"><span class="unit">元</span></div>';
      if (b) {
        var bc = cents(b);
        html += '<div style="padding:0 0 10px"><div class="bar ' + barClass(u, bc) + '"><i style="width:' + pct(u, bc).toFixed(1) + '%"></i></div>' +
          '<div class="budget-line" style="margin-top:6px"><span>已用 ¥' + fmt(u) + ' / ¥' + fmt(bc) + '</span><span>' +
          (u > bc ? '超支 ¥' + fmt(u - bc) : '剩余 ¥' + fmt(bc - u)) + '</span></div></div>';
      }
    });
    html += '<div class="hint">预算对每个月生效，输入后自动保存。</div></div>';
    return html + '</div>';
  }

  function viewMe() {
    var n = db.records.length;
    var html = topbar(false, '我的') + '<div class="wrap">';
    html += '<div class="card"><div class="summary">' +
      '<div><div class="k">记录</div><div class="v">' + n + '</div></div>' +
      '<div><div class="k">支出分类</div><div class="v">' + db.cats.expense.length + '</div></div>' +
      '<div><div class="k">收入分类</div><div class="v">' + db.cats.income.length + '</div></div></div></div>';

    html += '<div class="card-title" style="padding:0 4px">数据</div><div class="list">' +
      '<button class="li" data-act="exp-csv"><span class="nm">导出 CSV（全部）</span><span class="ex">Excel 可直接打开</span></button>' +
      '<button class="li" data-act="exp-csv-m"><span class="nm">导出 CSV（' + monthLabel(month) + '）</span><span class="arrow">›</span></button>' +
      '<button class="li" data-act="exp-json"><span class="nm">导出备份 JSON</span><span class="ex">换手机用</span></button>' +
      '<button class="li" data-act="imp-json"><span class="nm">导入备份 JSON</span><span class="arrow">›</span></button>' +
      '<button class="li" data-act="cats"><span class="nm">分类管理</span><span class="arrow">›</span></button>' +
      '<button class="li danger" data-act="wipe"><span class="nm">清空全部数据</span><span class="arrow">›</span></button>' +
      '</div>';

    html += '<div class="card-title" style="padding:0 4px">添加到主屏幕</div><div class="list">' +
      '<button class="li" data-act="howto"><span class="nm">在 iPhone 上怎么装</span><span class="arrow">›</span></button></div>';

    html += '<div class="notes">所有数据只保存在这台手机的浏览器里，不会上传任何服务器。<br>' +
      '建议每月导出一次备份；清除浏览器数据或换手机前，请先导出 JSON 备份。</div>';
    return html + '</div>';
  }

  /* ---------------- 弹层 ---------------- */

  function openSheet(state, html) {
    sheet = state;
    var body = typeof html === 'function' ? html() : html;
    $sheetRoot.innerHTML = '<div class="mask" data-act="close"></div><div class="sheet' +
      (state && state.small ? ' small' : '') + '">' + body + '</div>';
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    sheet = null;
    $sheetRoot.innerHTML = '';
    document.body.style.overflow = '';
  }

  function confirmSheet(title, desc, okText, onOk) {
    openSheet({ kind: 'confirm', small: true, onOk: onOk },
      '<div class="sheet-head"><span class="ttl">' + esc(title) + '</span><button data-act="close">取消</button></div>' +
      '<div class="sheet-body"><div style="font-size:14px;color:var(--sub);margin-bottom:16px;line-height:1.6">' + desc + '</div>' +
      '<button class="btn danger" data-act="confirm-ok">' + esc(okText) + '</button>' +
      '<button class="btn plain" data-act="close">取消</button></div>');
  }

  /* ---- 记一笔 / 编辑 ---- */

  function openRecord(rec) {
    openSheet({
      kind: 'record',
      id: rec ? rec.id : null,
      type: rec ? rec.type : 'expense',
      amt: rec ? String(rec.amount) : '',
      acc: null,
      op: null,
      cat: rec ? rec.cat : db.cats.expense[0].id,
      date: rec ? rec.date : today(),
      note: rec ? (rec.note || '') : ''
    }, recordHtml);
    syncRecord();
  }

  function recordHtml() {
    return (
      '<div class="sheet-head">' +
      (sheet.id ? '<button class="danger" data-act="rec-del">删除</button>' : '<button data-act="close">取消</button>') +
      '<span class="ttl">' + (sheet.id ? '编辑记录' : '记一笔') + '</span>' +
      '<button data-act="rec-save">保存</button></div>' +
      '<div class="sheet-body" style="flex:1">' +
      '<div class="seg" id="rec-seg">' +
      '<button data-act="rec-type" data-v="expense">支出</button>' +
      '<button data-act="rec-type" data-v="income">收入</button></div>' +
      '<div class="amountbox"><div class="tp" id="rec-catname"></div><div class="am" id="rec-amt"></div></div>' +
      '<div class="catgrid" id="rec-cats"></div>' +
      '<div class="meta">' +
      '<div class="field"><span class="nm">日期</span><input type="date" id="rec-date"></div>' +
      '<div class="field"><span class="nm">备注</span><input type="text" id="rec-note" maxlength="40" placeholder="选填"></div>' +
      '</div></div>' +
      '<div class="keypad">' +
      k('1') + k('2') + k('3') + '<button class="fn" data-k="back">⌫</button>' +
      k('4') + k('5') + k('6') + '<button class="fn" data-k="clear">清空</button>' +
      k('7') + k('8') + k('9') + '<button class="fn" data-k="today">今天</button>' +
      '<button data-k=".">.</button>' + k('0') + k('00') + '<button class="done" data-act="rec-save">完成</button>' +
      '</div>'
    );
  }
  function k(v) { return '<button data-k="' + v + '">' + v + '</button>'; }

  function syncRecord() {
    if (!sheet || sheet.kind !== 'record') return;
    var seg = document.querySelectorAll('#rec-seg button');
    for (var i = 0; i < seg.length; i++) {
      seg[i].classList.toggle('on', seg[i].getAttribute('data-v') === sheet.type);
    }
    var amtEl = document.getElementById('rec-amt');
    var txt = sheet.amt === '' ? '0.00' : sheet.amt;
    if (sheet.op && sheet.acc !== null) txt = sheet.acc + ' ' + sheet.op + ' ' + (sheet.amt || '');
    amtEl.textContent = '¥' + txt;
    amtEl.className = 'am ' + (sheet.type === 'expense' ? 'exp' : 'inc') + (sheet.amt === '' && sheet.acc === null ? ' zero' : '');
    document.getElementById('rec-catname').textContent = catById(sheet.cat).name;
    var grid = document.getElementById('rec-cats');
    grid.innerHTML = db.cats[sheet.type].map(function (c) {
      return '<button data-act="rec-cat" data-id="' + esc(c.id) + '"' + (c.id === sheet.cat ? ' class="on"' : '') + '>' +
        '<span class="avatar" style="background:' + esc(c.color) + '">' + esc(c.name.charAt(0)) + '</span>' +
        esc(c.name) + '</button>';
    }).join('');
    var dEl = document.getElementById('rec-date');
    if (dEl.value !== sheet.date) dEl.value = sheet.date;
    var nEl = document.getElementById('rec-note');
    if (document.activeElement !== nEl) nEl.value = sheet.note;
  }

  function currentValue() {
    if (!sheet) return 0;
    var cur = sheet.amt === '' ? 0 : Number(sheet.amt);
    if (sheet.op && sheet.acc !== null) return applyOp(sheet.acc, cur, sheet.op);
    return cur;
  }
  function applyOp(a, b, op) {
    var r = op === '+' ? a + b : a - b;
    return Math.max(0, Math.round(r * 100) / 100);
  }

  function keyPress(key) {
    if (!sheet || sheet.kind !== 'record') return;
    var ae = document.activeElement;
    if (ae && ae.tagName === 'INPUT') ae.blur();
    if (key === 'back') {
      sheet.amt = sheet.amt.slice(0, -1);
    } else if (key === 'clear') {
      sheet.amt = ''; sheet.acc = null; sheet.op = null;
    } else if (key === 'today') {
      sheet.date = today();
    } else if (key === '.') {
      if (sheet.amt.indexOf('.') < 0) sheet.amt = (sheet.amt === '' ? '0' : sheet.amt) + '.';
    } else if (key === '+' || key === '-') {
      var cur = sheet.amt === '' ? 0 : Number(sheet.amt);
      sheet.acc = sheet.acc !== null && sheet.op ? applyOp(sheet.acc, cur, sheet.op) : cur;
      sheet.op = key;
      sheet.amt = '';
    } else {
      var a = sheet.amt;
      if (a.indexOf('.') >= 0) {
        if (a.split('.')[1].length >= 2) return;
      } else if (a.length >= 9) {
        return;
      }
      if (a === '0') a = '';
      if (key === '00' && a === '') return;
      sheet.amt = a + key;
    }
    syncRecord();
  }

  function saveRecord() {
    var v = currentValue();
    if (!(v > 0)) { toast('请输入金额'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sheet.date)) { toast('请选择日期'); return; }
    var note = (document.getElementById('rec-note').value || '').trim();
    var before = null;
    if (sheet.id) {
      for (var i = 0; i < db.records.length; i++) {
        if (db.records[i].id === sheet.id) { before = db.records[i]; break; }
      }
    }
    if (before) {
      before.type = sheet.type;
      before.amount = v;
      before.cat = sheet.cat;
      before.date = sheet.date;
      before.note = note;
    } else {
      db.records.push({
        id: uid(), type: sheet.type, amount: v, cat: sheet.cat,
        date: sheet.date, note: note, ts: Date.now()
      });
    }
    if (!save()) return;
    month = sheet.date.slice(0, 7);
    var type = sheet.type, cat = sheet.cat;
    closeSheet();
    render();
    var msg = before ? '已更新' : '已记录';
    if (type === 'expense') {
      var b = cents(db.budget.cats[cat] || 0);
      if (b) {
        var u = 0;
        monthRecords(month).forEach(function (r) { if (r.type === 'expense' && r.cat === cat) u += cents(r.amount); });
        if (u > b) msg += ' · ' + catById(cat).name + '已超预算';
        else if (u >= b * 0.8) msg += ' · ' + catById(cat).name + '已用 ' + Math.round(u / b * 100) + '%';
      }
    }
    toast(msg);
  }

  function delRecord() {
    var id = sheet.id;
    confirmSheet('删除这条记录？', '删除后无法恢复。', '删除', function () {
      db.records = db.records.filter(function (r) { return r.id !== id; });
      save(); closeSheet(); render(); toast('已删除');
    });
  }

  /* ---- 分类管理 ---- */

  function openCats() {
    openSheet({ kind: 'cats', type: 'expense' },
      '<div class="sheet-head"><button data-act="close">完成</button><span class="ttl">分类管理</span>' +
      '<button data-act="cat-new">新增</button></div>' +
      '<div class="sheet-body"><div class="seg" id="cat-seg">' +
      '<button data-act="cat-type" data-v="expense">支出</button>' +
      '<button data-act="cat-type" data-v="income">收入</button></div>' +
      '<div class="rows" id="cat-list"></div>' +
      '<div class="hint">分类下有记录时不能删除，可以先改记录所属分类。</div></div>');
    syncCats();
  }
  function syncCats() {
    if (!sheet || sheet.kind !== 'cats') return;
    var seg = document.querySelectorAll('#cat-seg button');
    for (var i = 0; i < seg.length; i++) seg[i].classList.toggle('on', seg[i].getAttribute('data-v') === sheet.type);
    var used = {};
    db.records.forEach(function (r) { used[r.cat] = (used[r.cat] || 0) + 1; });
    document.getElementById('cat-list').innerHTML = db.cats[sheet.type].map(function (c) {
      return '<button class="row" data-act="cat-edit" data-id="' + esc(c.id) + '">' +
        '<span class="avatar" style="background:' + esc(c.color) + '">' + esc(c.name.charAt(0)) + '</span>' +
        '<span class="main"><div class="t">' + esc(c.name) + '</div><div class="s">' + (used[c.id] || 0) + ' 笔记录</div></span>' +
        '<span class="arrow" style="color:var(--sub)">›</span></button>';
    }).join('');
  }
  function openCatEdit(cat, type) {
    openSheet({ kind: 'cat', id: cat ? cat.id : null, type: type, color: cat ? cat.color : COLORS[0], isNew: !cat },
      '<div class="sheet-head"><button data-act="cats-back">返回</button><span class="ttl">' + (cat ? '编辑分类' : '新增分类') + '</span><span style="width:44px"></span></div>' +
      '<div class="sheet-body">' +
      '<div class="form-row"><label>名称</label><input type="text" id="cat-name" maxlength="8" placeholder="最多 8 个字" value="' + esc(cat ? cat.name : '') + '"></div>' +
      '<div class="form-row"><label>颜色</label><div class="swatches" id="cat-sw"></div></div>' +
      '<button class="btn" data-act="cat-save">保存</button>' +
      (cat ? '<button class="btn danger" data-act="cat-del">删除分类</button>' : '') +
      '</div>');
    syncSwatches();
  }
  function syncSwatches() {
    if (!sheet || sheet.kind !== 'cat') return;
    document.getElementById('cat-sw').innerHTML = COLORS.map(function (c) {
      return '<button data-act="cat-color" data-v="' + c + '" style="background:' + c + '"' + (c === sheet.color ? ' class="on"' : '') + '></button>';
    }).join('');
  }
  function saveCat() {
    var name = (document.getElementById('cat-name').value || '').trim();
    if (!name) { toast('请输入名称'); return; }
    var list = db.cats[sheet.type];
    for (var i = 0; i < list.length; i++) {
      if (list[i].name === name && list[i].id !== sheet.id) { toast('已有同名分类'); return; }
    }
    if (sheet.isNew) {
      list.push({ id: (sheet.type === 'expense' ? 'e_' : 'i_') + uid(), name: name, color: sheet.color });
    } else {
      for (var j = 0; j < list.length; j++) {
        if (list[j].id === sheet.id) { list[j].name = name; list[j].color = sheet.color; }
      }
    }
    save();
    openCats();
    render();
    toast('已保存');
  }
  function delCat() {
    var used = db.records.filter(function (r) { return r.cat === sheet.id; }).length;
    if (used) { toast('该分类下有 ' + used + ' 笔记录，不能删除'); return; }
    if (db.cats[sheet.type].length <= 1) { toast('至少保留一个分类'); return; }
    var id = sheet.id;
    confirmSheet('删除分类？', '「' + esc(catById(id).name) + '」下没有记录，可以安全删除。', '删除', function () {
      db.cats[sheet.type] = db.cats[sheet.type].filter(function (c) { return c.id !== id; });
      delete db.budget.cats[id];
      save(); openCats(); render(); toast('已删除');
    });
  }

  /* ---------------- 导入导出 ---------------- */

  function csvText(recs) {
    var rows = [['日期', '类型', '分类', '金额', '备注']];
    recs.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return (a.ts || 0) - (b.ts || 0);
    }).forEach(function (r) {
      rows.push([r.date, r.type === 'expense' ? '支出' : '收入', catById(r.cat).name, r.amount.toFixed(2), r.note || '']);
    });
    return '\ufeff' + rows.map(function (row) {
      return row.map(function (cell) {
        var s = String(cell);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n');
  }

  function deliver(name, text, mime) {
    try {
      var file = new File([text], name, { type: mime });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: name }).catch(function (e) {
          if (e && e.name !== 'AbortError') download(name, text, mime);
        });
        return;
      }
    } catch (e) { /* 落到下载 */ }
    download(name, text, mime);
  }
  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('已导出 ' + name);
  }

  function importJson(text) {
    var d;
    try { d = JSON.parse(text); } catch (e) { toast('文件不是有效的 JSON'); return; }
    if (!d || !Array.isArray(d.records)) { toast('文件结构不对，不是本 App 的备份'); return; }
    var add = 0;
    var have = {};
    db.records.forEach(function (r) { have[r.id] = 1; });
    d.records.forEach(function (r) {
      if (!r || (r.type !== 'expense' && r.type !== 'income')) return;
      if (!(r.amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) return;
      if (have[r.id]) return;
      have[r.id] = 1;
      db.records.push({
        id: r.id || uid(), type: r.type, amount: Math.round(r.amount * 100) / 100,
        cat: r.cat || db.cats[r.type][0].id, date: r.date, note: r.note || '', ts: r.ts || Date.now()
      });
      add++;
    });
    if (d.cats && Array.isArray(d.cats.expense) && Array.isArray(d.cats.income)) {
      ['expense', 'income'].forEach(function (t) {
        var ids = {};
        db.cats[t].forEach(function (c) { ids[c.id] = 1; });
        d.cats[t].forEach(function (c) {
          if (c && c.id && c.name && !ids[c.id]) db.cats[t].push({ id: c.id, name: String(c.name).slice(0, 8), color: c.color || COLORS[0] });
        });
      });
    }
    save(); render();
    toast('导入完成，新增 ' + add + ' 笔');
  }

  /* ---------------- 事件 ---------------- */

  document.addEventListener('click', function (e) {
    var keyBtn = e.target.closest('[data-k]');
    if (keyBtn) { keyPress(keyBtn.getAttribute('data-k')); return; }

    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    var id = el.getAttribute('data-id');

    switch (act) {
      case 'm-prev': month = shiftMonth(month, -1); render(); break;
      case 'm-next': if (month < curMonth()) { month = shiftMonth(month, 1); render(); } break;
      case 'm-now': month = curMonth(); render(); break;
      case 'go-budget': tab = 'budget'; render(); break;
      case 'ctype': chartType = el.getAttribute('data-v'); render(); break;
      case 'edit':
        for (var i = 0; i < db.records.length; i++) if (db.records[i].id === id) { openRecord(db.records[i]); break; }
        break;
      case 'close': closeSheet(); break;
      case 'confirm-ok': if (sheet && sheet.onOk) sheet.onOk(); break;

      case 'rec-type':
        sheet.type = el.getAttribute('data-v');
        sheet.cat = db.cats[sheet.type][0].id;
        syncRecord();
        break;
      case 'rec-cat': sheet.cat = id; syncRecord(); break;
      case 'rec-save': saveRecord(); break;
      case 'rec-del': delRecord(); break;

      case 'cats': openCats(); break;
      case 'cat-type': sheet.type = el.getAttribute('data-v'); syncCats(); break;
      case 'cat-new': openCatEdit(null, sheet.type); break;
      case 'cat-edit':
        var found = null;
        db.cats[sheet.type].forEach(function (c) { if (c.id === id) found = c; });
        openCatEdit(found, sheet.type);
        break;
      case 'cats-back': openCats(); break;
      case 'cat-color': sheet.color = el.getAttribute('data-v'); syncSwatches(); break;
      case 'cat-save': saveCat(); break;
      case 'cat-del': delCat(); break;

      case 'exp-csv': deliver('豪德记账-全部-' + today() + '.csv', csvText(db.records), 'text/csv'); break;
      case 'exp-csv-m': deliver('豪德记账-' + month + '.csv', csvText(monthRecords(month)), 'text/csv'); break;
      case 'exp-json': deliver('豪德记账-备份-' + today() + '.json', JSON.stringify(db, null, 2), 'application/json'); break;
      case 'imp-json': document.getElementById('file-input').click(); break;
      case 'wipe':
        confirmSheet('清空全部数据？', '共 ' + db.records.length + ' 笔记录和所有分类、预算都会被删除，无法恢复。建议先导出备份。', '确认清空', function () {
          db = defaultDb();
          save(); month = curMonth(); closeSheet(); render(); toast('已清空');
        });
        break;
      case 'howto':
        openSheet({ kind: 'info', small: true },
          '<div class="sheet-head"><span class="ttl">装到 iPhone 主屏幕</span><button data-act="close">知道了</button></div>' +
          '<div class="sheet-body"><div class="notes" style="padding:0">' +
          '<b>前提</b>：这个页面需要通过一个网址打开（本地文件不能安装）。<br><br>' +
          '<b>步骤</b><ol>' +
          '<li>用 iPhone 自带的 <b>Safari</b> 打开网址</li>' +
          '<li>点底部工具栏中间的 <b>分享</b> 按钮（方框加向上箭头）</li>' +
          '<li>在菜单里往下滑，找到 <b>添加到主屏幕</b></li>' +
          '<li>右上角点 <b>添加</b></li>' +
          '<li>从主屏幕图标打开，就是全屏 App，断网也能用</li>' +
          '</ol><br><b>注意</b>：必须从主屏幕图标打开才有全屏效果；在 Safari 标签页里打开会带地址栏。</div></div>');
        break;
    }
  });

  document.getElementById('tabbar').addEventListener('click', function (e) {
    var t = e.target.closest('.tab');
    if (t) { tab = t.getAttribute('data-tab'); render(); window.scrollTo(0, 0); return; }
    if (e.target.closest('#fab')) openRecord(null);
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'rec-note' && sheet && sheet.kind === 'record') sheet.note = t.value;
    if (t.id === 'rec-date' && sheet && sheet.kind === 'record') { sheet.date = t.value; return; }
    var b = t.getAttribute && t.getAttribute('data-budget');
    if (b) {
      var raw = t.value.replace(/[^\d.]/g, '');
      var parts = raw.split('.');
      if (parts.length > 2) raw = parts[0] + '.' + parts.slice(1).join('');
      if (parts[1] && parts[1].length > 2) raw = parts[0] + '.' + parts[1].slice(0, 2);
      var v = Number(raw);
      if (b === 'total') db.budget.total = v > 0 ? v : 0;
      else if (v > 0) db.budget.cats[b] = v;
      else delete db.budget.cats[b];
      save();
      render();
      var again = document.querySelector('[data-budget="' + b + '"]');
      if (again) {
        again.focus();
        var len = again.value.length;
        try { again.setSelectionRange(len, len); } catch (err) { /* 部分输入框不支持 */ }
      }
    }
  });

  document.getElementById('file-input').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () { importJson(String(reader.result || '')); };
    reader.onerror = function () { toast('读取文件失败'); };
    reader.readAsText(f);
    e.target.value = '';
  });

  /* ---------------- 启动 ---------------- */

  applyTheme();
  render();

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* 离线能力不可用不影响记账 */ });
    });
  }
})();
