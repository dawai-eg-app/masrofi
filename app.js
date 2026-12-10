/* مصروفي — تطبيق أوفلاين للدخل والمصروفات، البيانات على الجهاز فقط */
(function () {
  'use strict';

  var KEY = 'masrofi_v1';
  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var CATS = ['أكل','مواصلات','بيت','صحة','تعليم','تاني'];

  function uid(p) { return (p || 'x') + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36); }
  function curMonth() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function isoOf(y, m, d) { return y + '-' + pad2(m + 1) + '-' + pad2(d); }
  function todayISO() { var d = new Date(); return isoOf(d.getFullYear(), d.getMonth(), d.getDate()); }

  function blank() {
    return {
      v: 3,
      month: curMonth(),
      incomes: [
        { id: uid('i'), name: 'راتب المدرسة', amount: 8500, got: {} },
        { id: uid('i'), name: 'راتب الصيدلية', amount: 0, got: {} },
        { id: uid('i'), name: 'حوافز', amount: 0, got: {} },
        { id: uid('i'), name: 'دخل إضافي ١', amount: 0, got: {} },
        { id: uid('i'), name: 'دخل إضافي ٢', amount: 0, got: {} }
      ],
      monthly: ['إيجار', 'كهرباء', 'غاز', 'مياه', 'نت', 'موبايل'].map(function (n) {
        return { id: uid('m'), name: n, amount: 0, paid: {} };
      }),
      daily: []
    };
  }

  var st;
  function normalize() {
    st.incomes = st.incomes || []; st.monthly = st.monthly || []; st.daily = st.daily || [];
    if (!st.month) st.month = curMonth();
    st.incomes.forEach(function (x) { x.got = x.got || {}; });
    st.monthly.forEach(function (x) { x.paid = x.paid || {}; });
    migrate();
  }

  /* ترحيل: نشيل «دروس» لو لسه فاضي، ونسمّي المصادر بالاسم الصح، ونضيف البنود الناقصة */
  function migrate() {
    if (st.v === 3) return;
    var untouched = function (x) {
      return !Number(x.amount) && (!x.got || Object.keys(x.got).length === 0);
    };
    st.incomes = st.incomes.filter(function (x) {
      return !(x.name === 'دروس' && untouched(x));
    });
    st.incomes.forEach(function (x) {
      if (x.name === 'راتب') x.name = 'راتب المدرسة';
      if (x.name === 'حافز') x.name = 'حوافز';
    });
    [['راتب المدرسة', 8500], ['راتب الصيدلية', 0], ['حوافز', 0],
     ['دخل إضافي ١', 0], ['دخل إضافي ٢', 0]].forEach(function (d) {
      var has = st.incomes.some(function (x) { return x.name === d[0]; });
      if (!has) st.incomes.push({ id: uid('i'), name: d[0], amount: d[1], got: {} });
    });
    var order = ['راتب المدرسة', 'راتب الصيدلية', 'حوافز', 'دخل إضافي ١', 'دخل إضافي ٢'];
    st.incomes.sort(function (a, b) {
      var ia = order.indexOf(a.name), ib = order.indexOf(b.name);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    st.v = 3;
    save();
  }
  function load() {
    try { var raw = localStorage.getItem(KEY); st = raw ? JSON.parse(raw) : blank(); }
    catch (e) { st = blank(); }
    normalize();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  function fmt(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '0';
    return (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  function el(id) { return document.getElementById(id); }
  function h(tag, cls, html) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (html !== undefined && html !== null) d.innerHTML = html;
    return d;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]; }); }
  function monthLabel(m) { var p = m.split('-'); return MONTHS[Number(p[1]) - 1] + ' ' + p[0]; }

  function sumBy(arr, f) { return arr.reduce(function (a, x) { return a + (f(x) || 0); }, 0); }

  function stats() {
    var m = st.month;
    var incExp = sumBy(st.incomes, function (x) { return Number(x.amount); });
    var incGot = sumBy(st.incomes.filter(function (x) { return x.got[m]; }), function (x) { return Number(x.amount); });
    var dailyRows = st.daily.filter(function (x) { return (x.date || '').slice(0, 7) === m; });
    var dailyTotal = sumBy(dailyRows, function (x) { return Number(x.amount); });
    var monthlyTotal = sumBy(st.monthly, function (x) { return Number(x.amount); });
    var monthlyPaid = sumBy(st.monthly.filter(function (x) { return x.paid[m]; }), function (x) { return Number(x.amount); });
    var expenses = dailyTotal + monthlyTotal;
    return {
      month: m, incExp: incExp, incGot: incGot,
      dailyRows: dailyRows, dailyTotal: dailyTotal,
      monthlyTotal: monthlyTotal, monthlyPaid: monthlyPaid,
      expenses: expenses, left: incExp - expenses
    };
  }

  /* ---------- الرئيسية ---------- */
  function renderHome() {
    var s = stats();
    el('mLabel').textContent = monthLabel(st.month);
    el('sInc').textContent = fmt(s.incExp);
    el('sExp').textContent = fmt(s.expenses);
    var pct = s.incExp > 0 ? Math.round((s.expenses / s.incExp) * 100) : 0;
    el('sBar').style.width = Math.min(100, pct) + '%';
    el('sPct').textContent = pct + '% من الدخل اتصرف';

    var lb = el('leftBox'); lb.innerHTML = '';
    var ok = s.left >= 0;
    lb.appendChild(h('div', 'left ' + (ok ? 'ok' : 'no'),
      '<span>' + (ok ? 'فاضل معاك' : 'صرفت زيادة') + '</span><span class="amt">' + fmt(Math.abs(s.left)) + '</span>'));

    el('sRecv').textContent = s.incExp > 0
      ? 'وصل من الدخل ' + fmt(s.incGot) + ' — لسه ' + fmt(s.incExp - s.incGot)
      : 'ضيف مصادر دخلك من صفحة «الدخل».';

    var br = el('homeBreak'); br.innerHTML = '';
    [['مصروفات يومية', s.dailyTotal, ''],
     ['مصروفات شهرية', s.monthlyTotal, 'اتدفع منها ' + fmt(s.monthlyPaid)],
     ['إجمالي المصروفات', s.expenses, '']].forEach(function (r, i) {
      var row = h('div', 'row');
      row.appendChild(h('div', '', '<div class="nm">' + r[0] + '</div>' + (r[2] ? '<div class="sm">' + r[2] + '</div>' : '')));
      row.appendChild(h('span', 'num', fmt(r[1])));
      if (i === 2) row.style.borderTop = '2px solid var(--brand)';
      br.appendChild(row);
    });

    var last = s.dailyRows.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); }).slice(0, 4);
    var lb2 = el('homeLast'); lb2.innerHTML = '';
    if (!last.length) lb2.appendChild(h('div', 'empty', 'مفيش مصروفات مسجلة الشهر ده.<br>اضغط «+ مصروف» تحت.'));
    else last.forEach(function (x) {
      var d = x.date ? new Date(x.date + 'T00:00:00') : null;
      var row = h('div', 'row');
      row.appendChild(h('div', '', '<div class="nm">' + esc(x.name || x.cat) + '</div>' +
        '<div class="sm">' + (d ? d.getDate() + ' ' + MONTHS[d.getMonth()] : '') + '</div>'));
      row.appendChild(h('span', 'num', fmt(Number(x.amount))));
      lb2.appendChild(row);
    });
  }

  /* ---------- المصروفات ---------- */
  var seg = 'daily';
  function renderExp() {
    el('segDaily').classList.toggle('on', seg === 'daily');
    el('segMonthly').classList.toggle('on', seg === 'monthly');
    var box = el('expBody'); box.innerHTML = '';
    var s = stats();

    if (seg === 'daily') {
      var card0 = h('div', 'card');
      card0.appendChild(h('h2', '', 'مصروفات ' + monthLabel(st.month) + ' <span class="n">' + fmt(s.dailyTotal) + '</span>'));
      box.appendChild(card0);
      if (!s.dailyRows.length) {
        card0.appendChild(h('div', 'empty', 'مفيش مصروفات يومية الشهر ده.'));
        return;
      }
      var groups = {}, order = [];
      s.dailyRows.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); })
        .forEach(function (x) {
          if (!groups[x.date]) { groups[x.date] = []; order.push(x.date); }
          groups[x.date].push(x);
        });
      order.forEach(function (dt) {
        var rows = groups[dt];
        var d = new Date(dt + 'T00:00:00');
        var card = h('div', 'card');
        card.appendChild(h('h2', '', 'يوم ' + d.getDate() + ' ' + MONTHS[d.getMonth()] +
          ' <span class="n">' + fmt(sumBy(rows, function (x) { return Number(x.amount); })) + '</span>'));
        rows.forEach(function (x) {
          var row = h('div', 'row');
          row.style.cursor = 'pointer';
          row.appendChild(h('div', '', '<div class="nm">' + esc(x.name || x.cat) + '</div>' +
            (x.name && x.cat && x.name !== x.cat ? '<div class="sm">' + esc(x.cat) + '</div>' : '')));
          row.appendChild(h('span', 'num', fmt(Number(x.amount))));
          row.onclick = function () { openSheet('daily', x.id); };
          card.appendChild(row);
        });
        box.appendChild(card);
      });
    } else {
      var card = h('div', 'card');
      card.appendChild(h('h2', '', 'المصروفات الشهرية الثابتة'));
      var list = h('div', '');
      st.monthly.forEach(function (x) {
        var row = h('div', 'row');
        var left = h('div', '');
        left.style.cursor = 'pointer';
        left.style.flex = '1';
        left.appendChild(h('div', 'nm', esc(x.name)));
        left.appendChild(h('div', 'sm', x.paid[st.month] ? 'اتدفع الشهر ده' : 'لسه ما اتدفعش'));
        left.onclick = function () { openSheet('monthly', x.id); };
        var tick = h('button', 'tick' + (x.paid[st.month] ? ' on' : ''), x.paid[st.month] ? '✓' : '');
        tick.onclick = function () {
          if (x.paid[st.month]) delete x.paid[st.month]; else x.paid[st.month] = true;
          save(); renderAll();
        };
        row.appendChild(left);
        row.appendChild(h('span', 'num', fmt(Number(x.amount))));
        row.appendChild(tick);
        list.appendChild(row);
      });
      card.appendChild(list);
      var tot = h('div', 'row');
      tot.style.borderTop = '2px solid var(--brand)';
      tot.appendChild(h('div', 'nm', 'الإجمالي'));
      tot.appendChild(h('div', 'num', fmt(s.monthlyTotal) + '  (اتدفع ' + fmt(s.monthlyPaid) + ')'));
      card.appendChild(tot);
      var add = h('button', 'addmini', '+ بند شهري');
      add.style.marginTop = '10px';
      add.onclick = function () { openSheet('monthly', null); };
      card.appendChild(add);
      box.appendChild(card);
    }
  }

  /* ---------- الدخل ---------- */
  function renderInc() {
    var s = stats();
    el('mLabel').textContent = monthLabel(st.month);
    var list = el('incList'); list.innerHTML = '';
    if (!st.incomes.length) list.appendChild(h('div', 'empty', 'ضيف مصادر دخلك.'));
    st.incomes.forEach(function (x) {
      var row = h('div', 'row');
      var left = h('div', '');
      left.style.cursor = 'pointer'; left.style.flex = '1';
      left.appendChild(h('div', 'nm', esc(x.name)));
      left.appendChild(h('div', 'sm', x.got[st.month] ? 'وصل الشهر ده' : 'لسه ما وصلش'));
      left.onclick = function () { openSheet('income', x.id); };
      var tick = h('button', 'tick' + (x.got[st.month] ? ' on' : ''), x.got[st.month] ? '✓' : '');
      tick.onclick = function () {
        if (x.got[st.month]) delete x.got[st.month]; else x.got[st.month] = true;
        save(); renderAll();
      };
      row.appendChild(left);
      row.appendChild(h('span', 'num', fmt(Number(x.amount))));
      row.appendChild(tick);
      list.appendChild(row);
    });
    el('incTotal').textContent = fmt(s.incExp);
  }

  function renderAll() { renderHome(); renderExp(); renderInc(); }

  /* ---------- التنقل ---------- */
  var VIEWS = ['home', 'exp', 'inc', 'more'];
  function route() {
    var v = (location.hash || '#/home').replace('#/', '');
    if (VIEWS.indexOf(v) < 0) v = 'home';
    VIEWS.forEach(function (x) { el('v-' + x).hidden = (x !== v); });
    Array.prototype.forEach.call(document.querySelectorAll('nav.tabs a'), function (a) {
      a.classList.toggle('on', a.getAttribute('data-v') === v);
    });
    el('ttl').textContent = { home:'مصروفي', exp:'المصروفات', inc:'الدخل', more:'تاني' }[v];
    el('actionbar').style.display = (v === 'more') ? 'none' : 'flex';
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  /* ---------- الشيت ---------- */
  var sh = { mode:null, cat:null, editId:null };

  function setDateFields(iso) {
    var d = iso ? new Date(iso + 'T00:00:00') : new Date();
    if (isNaN(d.getTime())) d = new Date();
    el('shDay').value = d.getDate();
    el('shMon').value = d.getMonth();
    el('shYear').value = d.getFullYear();
  }
  function readDateFields() {
    var day = Number(el('shDay').value), mon = Number(el('shMon').value), yr = Number(el('shYear').value);
    if (!(day >= 1 && day <= 31) || !(yr >= 2000 && yr <= 2100)) return null;
    var d = new Date(yr, mon, day);
    if (d.getMonth() !== mon) return null;
    return { iso: isoOf(yr, mon, day), d: d };
  }

  function openSheet(mode, editId) {
    sh.mode = mode; sh.editId = editId || null; sh.cat = null;
    var cats = el('shCats'); cats.innerHTML = '';
    el('shForm').hidden = true;
    el('shDel').hidden = true;
    el('shDateRow').style.display = (mode === 'daily') ? 'grid' : 'none';
    el('shNameWrap').hidden = (mode === 'daily');

    if (mode === 'daily') {
      el('shTitle').textContent = editId ? 'تعديل مصروف' : 'سجّل مصروف';
      el('shHint').textContent = 'اختار النوع، اكتب المبلغ، واضغط حفظ.';
      cats.hidden = false;
      if (editId) {
        var x = st.daily.filter(function (r) { return r.id === editId; })[0];
        if (!x) return;
        sh.cat = x.cat; sh.name = x.name;
        cats.hidden = true;
        el('shNameWrap').hidden = false;
        el('shName').value = x.name || x.cat;
        el('shAmt').value = x.amount;
        setDateFields(x.date);
        el('shForm').hidden = false;
        el('shDel').hidden = false;
      } else {
        CATS.forEach(function (c) {
          var b = h('button', '', esc(c));
          b.onclick = function () {
            sh.cat = c;
            Array.prototype.forEach.call(cats.children, function (n) { n.classList.remove('on'); });
            b.classList.add('on');
            el('shNameWrap').hidden = (c !== 'تاني');
            if (c === 'تاني') { el('shName').value = ''; el('shName').placeholder = 'اكتب البيان'; }
            el('shAmt').value = '';
            setDateFields(todayISO());
            el('shForm').hidden = false;
            el('shAmt').focus();
          };
          cats.appendChild(b);
        });
      }
    } else if (mode === 'monthly' || mode === 'income') {
      cats.hidden = true;
      var isInc = mode === 'income';
      el('shTitle').textContent = editId
        ? (isInc ? 'تعديل مصدر دخل' : 'تعديل بند شهري')
        : (isInc ? 'مصدر دخل جديد' : 'بند شهري جديد');
      el('shHint').textContent = isInc ? 'اسم المصدر والمبلغ المتوقع كل شهر.' : 'اسم البند والمبلغ الشهري.';
      var obj = editId ? (isInc ? st.incomes : st.monthly).filter(function (r) { return r.id === editId; })[0] : null;
      el('shName').value = obj ? obj.name : '';
      el('shName').placeholder = isInc ? 'مثال: راتب' : 'مثال: إيجار';
      el('shAmt').value = obj ? obj.amount : '';
      el('shForm').hidden = false;
      el('shDel').hidden = !editId;
      el('shAmt').focus();
    }
    el('sheet').classList.add('on');
  }
  function closeSheet() { el('sheet').classList.remove('on'); }

  function toast(msg) {
    var t = el('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._h); toast._h = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  function saveSheet() {
    var amt = Number(el('shAmt').value);
    if (!(amt >= 0)) { toast('اكتب مبلغ صح'); return; }

    if (sh.mode === 'daily') {
      if (!sh.cat && !sh.editId) { toast('اختار نوع المصروف'); return; }
      if (!(amt > 0)) { toast('اكتب مبلغ أكبر من صفر'); return; }
      var got = readDateFields();
      if (!got) { toast('راجع اليوم والشهر والسنة'); return; }
      var name = (sh.cat === 'تاني' || sh.editId) ? (el('shName').value || '').trim() : sh.cat;
      if (sh.cat === 'تاني' && !name) { toast('اكتب البيان'); return; }
      if (sh.editId) {
        st.daily.forEach(function (x) {
          if (x.id === sh.editId) { x.amount = amt; x.date = got.iso; x.name = name || x.cat; }
        });
      } else {
        st.daily.push({ id: uid('d'), cat: sh.cat, name: name || sh.cat, amount: amt, date: got.iso });
      }
      st.month = got.iso.slice(0, 7);
      save(); closeSheet(); renderAll();
      toast('تم تسجيل ' + fmt(amt));
      return;
    }

    var nm = (el('shName').value || '').trim();
    if (!nm) { toast('اكتب الاسم'); return; }
    var arr = (sh.mode === 'income') ? st.incomes : st.monthly;
    if (sh.editId) {
      arr.forEach(function (x) { if (x.id === sh.editId) { x.name = nm; x.amount = amt; } });
    } else {
      arr.push({ id: uid(sh.mode === 'income' ? 'i' : 'm'), name: nm, amount: amt,
        got: {}, paid: {} });
    }
    save(); closeSheet(); renderAll();
    toast(sh.editId ? 'اتعدل' : 'اتضاف');
  }

  function deleteSheet() {
    if (!sh.editId) return;
    if (!confirm('تمسحه؟')) return;
    if (sh.mode === 'daily') st.daily = st.daily.filter(function (x) { return x.id !== sh.editId; });
    else if (sh.mode === 'income') st.incomes = st.incomes.filter(function (x) { return x.id !== sh.editId; });
    else st.monthly = st.monthly.filter(function (x) { return x.id !== sh.editId; });
    save(); closeSheet(); renderAll(); toast('اتمسح');
  }

  /* ---------- تصدير ---------- */
  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  function exportCsv() {
    var lines = ['النوع,البيان,المبلغ,التاريخ,الحالة'];
    st.daily.slice().sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); })
      .forEach(function (x) {
        lines.push(['مصروف يومي', '"' + (x.name || x.cat) + '"', Number(x.amount) || 0, x.date, ''].join(','));
      });
    st.monthly.forEach(function (x) {
      lines.push(['مصروف شهري', '"' + x.name + '"', Number(x.amount) || 0, st.month, x.paid[st.month] ? 'اتدفع' : 'لسه'].join(','));
    });
    st.incomes.forEach(function (x) {
      lines.push(['دخل', '"' + x.name + '"', Number(x.amount) || 0, st.month, x.got[st.month] ? 'وصل' : 'لسه'].join(','));
    });
    if (lines.length === 1) { toast('مفيش حاجة تتصدّر'); return; }
    download('مصروفي_' + st.month + '.csv', '\uFEFF' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
    toast('تم تنزيل الملف');
  }

  function exportJson() {
    download('نسخة_مصروفي_' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(st, null, 2), 'application/json');
    toast('تم تنزيل النسخة');
  }

  function restoreJson(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var obj = JSON.parse(fr.result);
        if (!obj || !Array.isArray(obj.daily)) throw new Error('bad');
        if (!confirm('هيتم استبدال البيانات الحالية بالنسخة دي. تمام؟')) return;
        st = obj; normalize(); save(); renderAll(); toast('تم الاسترجاع');
      } catch (e) { toast('الملف مش نسخة صحيحة'); }
    };
    fr.readAsText(file);
  }

  /* ---------- ربط ---------- */
  el('fabExp').onclick = function () { openSheet(seg === 'monthly' ? 'monthly' : 'daily', null); };
  el('fabInc').onclick = function () { openSheet('income', null); };
  el('addInc').onclick = function () { openSheet('income', null); };
  el('segDaily').onclick = function () { seg = 'daily'; renderExp(); };
  el('segMonthly').onclick = function () { seg = 'monthly'; renderExp(); };
  el('prevM').onclick = function () { shiftMonth(-1); };
  el('nextM').onclick = function () { shiftMonth(1); };
  function shiftMonth(k) {
    var p = st.month.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1 + k, 1);
    st.month = d.getFullYear() + '-' + pad2(d.getMonth() + 1);
    save(); renderAll();
  }
  el('sheet').onclick = function (e) { if (e.target === el('sheet')) closeSheet(); };
  el('shSave').onclick = saveSheet;
  el('shDel').onclick = deleteSheet;
  el('shCancel').onclick = closeSheet;
  el('btnCsv').onclick = exportCsv;
  el('btnJson').onclick = exportJson;
  el('btnRestore').onclick = function () { el('fileJson').click(); };
  el('fileJson').onchange = function (e) { if (e.target.files[0]) restoreJson(e.target.files[0]); };
  el('btnWipe').onclick = function () {
    if (!confirm('هتمسح كل الدخل والمصروفات. متأكد؟')) return;
    var m = st.month; st = blank(); st.month = m; save(); renderAll(); toast('اتمسح كله');
  };

  (function fillMonths() {
    var sel = el('shMon');
    MONTHS.forEach(function (m, i) {
      var o = document.createElement('option');
      o.value = i; o.textContent = m; sel.appendChild(o);
    });
  })();

  load(); route(); renderAll();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
