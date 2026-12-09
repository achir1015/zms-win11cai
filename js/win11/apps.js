/* 虛擬 Windows 11 的應用程式：檔案總管、記事本、文書處理、設定、Windows 安全性、瀏覽器、剪取工具、工作管理員、
 * 小算盤、相片、Microsoft Store（以及從商店安裝的練習用 App）。
 * 每個程式：{ name, icon, size, single, init(w, data, sim), title(w), render(w, sim) → HTML, owns(t), act(w, a, t, info, sim),
 *            key(w, k, sim), dirty(w), beforeClose(w, sim), after(w, sim) } */
(function (global) {
  'use strict';
  const X = global.Win11;
  const { esc, attr } = X;
  const F = X.fsOps;
  const P = X.parentOf, B = X.baseOf;
  const A = X.apps;
  const btn = (t, l, text, cls) => '<button class="' + (cls || '') + '"' + attr(t, l) + '>' + text + '</button>';

  // ================================================================ 檔案總管
  const NAV = [['home', '🏠', '常用'], ['桌面', '🖥️', '桌面'], ['下載', '⬇️', '下載'], ['文件', '📄', '文件'], ['圖片', '🖼️', '圖片'], ['音樂', '🎵', '音樂'], ['影片', '🎬', '影片'], ['thispc', '💻', '本機'], ['USB', '💾', 'USB 隨身碟 (E:)'], ['♻', '🗑️', '資源回收筒']];
  const locName = (sim, p) => {
    if (p === 'home') return '常用';
    if (p === 'thispc') return '本機';
    if (p === '♻') return '資源回收筒';
    if (p === 'USB') return 'USB 隨身碟 (E:)';
    return B(p);
  };
  A.explorer = {
    name: '檔案總管', icon: '📁', size: [900, 540], kw: '資料夾 檔案',
    init(w, data) { w.d = { path: data.path || 'home', sel: [], hist: [], fwd: [], rename: null, view: 'icons', drop: null, q: '' }; },
    reopen(w, data) { if (data.path) go(w, data.path); },
    title(w, sim) { return locName(sim, w.d.path); },
    owns: (t) => /^ex:/.test(t),
    render(w, sim) {
      const st = sim.st, d = w.d;
      if (d.path !== 'home' && d.path !== 'thispc' && d.path !== '♻' && !st.fs[d.path]) d.path = 'thispc';
      const inBin = d.path === '♻';
      const tb = inBin
        ? btn('ex:empty', '清空資源回收筒', '🧹 清空資源回收筒', 'nofocus') + btn('ex:restore', '還原選取的項目', '↩️ 還原選取的項目', 'nofocus') + btn('ex:restore-all', '還原所有項目', '↩️ 還原所有項目', 'nofocus')
        : btn('ex:new', '「新增」按鈕', '＋ 新增 ▾', 'nofocus primary') + '<span class="sep"></span>' +
          btn('ex:cut', '剪下（剪刀）', '✂️', 'nofocus ic') + btn('ex:copy', '複製', '📄', 'nofocus ic') + btn('ex:paste', '貼上', '📋', 'nofocus ic') + btn('ex:rename', '重新命名', '✏️', 'nofocus ic') + btn('ex:delete', '刪除（垃圾桶）', '🗑️', 'nofocus ic') + '<span class="sep"></span>' +
          btn('ex:sort', '排序', '⇅ 排序 ▾', 'nofocus') + btn('ex:viewmenu', '「檢視」按鈕', '▦ 檢視 ▾', 'nofocus') + btn('ex:more', '「⋯」更多選項', '⋯', 'nofocus ic');
      let drop = '';
      if (d.drop === 'new') drop = pop('ex-new', [['ex:new:folder', '📁 資料夾'], ['ex:new:txt', '📄 文字文件'], ['ex:new:docx', '📝 文書文件']]);
      if (d.drop === 'view') drop = pop('ex-view', [['ex:v:icons', (d.view === 'icons' ? '● ' : '') + '大圖示'], ['ex:v:details', (d.view === 'details' ? '● ' : '') + '詳細資料'], ['-'], ['ex:show:ext', (st.set.showExt ? '☑' : '☐') + ' 顯示 ▸ 副檔名'], ['ex:show:hidden', (st.set.showHidden ? '☑' : '☐') + ' 顯示 ▸ 隱藏的項目']]);
      if (d.drop === 'sort') drop = pop('ex-sort', [['ex:sort:name', '名稱'], ['ex:sort:size', '大小'], ['ex:sort:date', '修改日期']]);
      if (d.drop === 'more') drop = pop('ex-more', [['ex:selall', '全選（Ctrl+A）'], ['ex:zip', '壓縮成 ZIP 檔案'], ['ex:unzip', '解壓縮全部'], ['ex:props', '內容']]);
      const crumbs = d.path === 'home' || d.path === 'thispc' || d.path === '♻' ? locName(sim, d.path) : (d.path.startsWith('USB') ? '本機 › ' : '') + d.path.split('/').map((x) => (x === 'USB' ? 'USB 隨身碟 (E:)' : x)).join(' › ');
      let html = '<div class="ex-tb">' + tb + drop + '</div>' +
        '<div class="ex-addr">' + btn('ex:back', '上一頁（←）', '←', 'ic nofocus') + btn('ex:fwd', '下一頁（→）', '→', 'ic nofocus') + btn('ex:up', '上一層（↑）', '↑', 'ic nofocus') +
        '<div class="crumb"' + attr('ex:addr', '網址列（目前位置）') + '>' + esc(crumbs) + '</div><input class="ex-q" placeholder="🔍 搜尋 ' + esc(locName(sim, d.path)) + '"' + attr('ex:search', '檔案總管的搜尋方塊') + ' value="' + esc(d.q || '') + '"></div>' +
        '<div class="ex-main"><div class="ex-nav">';
      for (const [p, ic, n] of NAV) {
        if (p === 'USB' && !st.fs.USB) continue;
        html += '<div class="nv' + (d.path === p || (p !== 'home' && d.path.startsWith(p + '/')) ? ' on' : '') + '"' + attr('ex:nav:' + p, '左邊窗格的「' + n + '」') + (st.fs[p] && st.fs[p].type === 'dir' ? ' data-drop="' + esc(p) + '"' : p === '♻' ? ' data-drop="♻"' : '') + '>' + ic + ' ' + esc(n) + '</div>';
        if (p === '影片') html += '<hr>';
      }
      html += '</div><div class="ex-list ' + d.view + '"' + attr('ex:blank', '檔案清單的空白處') + (st.fs[d.path] && st.fs[d.path].type === 'dir' ? ' data-drop="' + esc(d.path) + '"' : '') + '>';
      html += listHtml(w, sim) + '</div></div>';
      const items = itemsOf(w, sim);
      html += '<div class="ex-status">' + items.length + ' 個項目' + (d.sel.length ? '　｜　已選取 ' + d.sel.length + ' 個項目' : '') + (st.clip ? '　｜　剪貼簿：' + (st.clip.op === 'cut' ? '剪下' : '複製') + ' ' + st.clip.paths.map(B).join('、') : '') + '</div>';
      return html;
    },
    act(w, a, t, info, sim) {
      const st = sim.st, d = w.d;
      let m;
      if (t !== 'ex:new' && t !== 'ex:viewmenu' && t !== 'ex:sort' && t !== 'ex:more' && a === 'click') d.drop = null;
      if (t === 'ex:new') { d.drop = d.drop === 'new' ? null : 'new'; return; }
      if (t === 'ex:viewmenu') { d.drop = d.drop === 'view' ? null : 'view'; return; }
      if (t === 'ex:sort') { d.drop = d.drop === 'sort' ? null : 'sort'; return; }
      if (t === 'ex:more') { d.drop = d.drop === 'more' ? null : 'more'; return; }
      if ((m = /^ex:new:(\w+)$/.exec(t))) { newItem(w, sim, m[1]); return; }
      if ((m = /^ex:v:(\w+)$/.exec(t))) { d.view = m[1]; return; }
      if ((m = /^ex:sort:(\w+)$/.exec(t))) { st.set.sortBy = m[1]; return; }
      if (t === 'ex:show:ext') { st.set.showExt = !st.set.showExt; sim.emit({ a: 'setting', t: 'setting:showExt', key: 'showExt', value: st.set.showExt }); return; }
      if (t === 'ex:show:hidden') { st.set.showHidden = !st.set.showHidden; sim.emit({ a: 'setting', t: 'setting:showHidden', key: 'showHidden', value: st.set.showHidden }); return; }
      if ((m = /^ex:nav:(.+)$/.exec(t))) { if (a === 'drag') return; if (a === 'rclick') return; go(w, m[1]); return; }
      if (t === 'ex:back') { if (d.hist.length) { d.fwd.push(d.path); d.path = d.hist.pop(); d.sel = []; } return; }
      if (t === 'ex:fwd') { if (d.fwd.length) { d.hist.push(d.path); d.path = d.fwd.pop(); d.sel = []; } return; }
      if (t === 'ex:up') { const p = d.path; if (p === 'home' || p === 'thispc' || p === '♻') return; go(w, P(p) || (p === 'USB' ? 'thispc' : 'home')); return; }
      if (t === 'ex:addr') return;
      if (t === 'ex:search') { if (a === 'input') { d.q = info.value; const el = info.el; X._act; sim.render(); const e2 = sim.find('ex:search'); if (e2 && el) { e2.focus(); e2.setSelectionRange(e2.value.length, e2.value.length); } return true; } return; }
      if (t === 'ex:rename-input') { if (a === 'input') { d.renameVal = info.value; return true; } return true; }
      if (t === 'ex:blank') {
        if (a === 'click') { finishRename(w, sim); d.sel = []; return; }
        if (a === 'rclick') { finishRename(w, sim); d.sel = []; if (d.path === '♻' || d.path === 'home' || d.path === 'thispc') return; st.ui.menu = { x: info.x || 600, y: info.y || 300, items: X.menuFor(sim, 'exblank'), kind: 'ex-blank', w: w.id }; return; }
        return;
      }
      if ((m = /^ex:item:(.+)$/.exec(t))) {
        const p = m[1];
        if (/^♻:\d+$/.test(p)) {
          const i = Number(p.slice(2));
          if (a === 'click') d.sel = [p];
          if (a === 'rclick') { d.sel = [p]; st.ui.menu = { x: info.x || 600, y: info.y || 300, items: X.menuFor(sim, 'recycled'), kind: 'bin-item', w: w.id, p: i }; }
          if (a === 'dblclick') st.ui.dlg = { kind: 'info', title: st.recycle[i].name, msg: '在資源回收筒裡的檔案不能直接開啟，要先「還原」。' };
          return;
        }
        if (/^zip:/.test(p)) { if (a === 'dblclick') st.ui.dlg = { kind: 'info', title: '壓縮檔', msg: '這是壓縮檔裡面的檔案。要使用它，請先按上面的「解壓縮全部」。' }; d.sel = [p]; return; }
        if (a === 'click') { if (d.rename && d.rename !== p) finishRename(w, sim); d.sel = info.ctrl ? (d.sel.includes(p) ? d.sel.filter((x) => x !== p) : d.sel.concat([p])) : [p]; return; }
        if (a === 'dblclick') { d.sel = [p]; const n = st.fs[p]; if (n && (n.type === 'dir' || X.extOf(p) === 'zip')) go(w, p); else X.openFile(sim, p); return; }
        if (a === 'rclick') { if (!d.sel.includes(p)) d.sel = [p]; st.ui.menu = { x: info.x || 600, y: info.y || 300, items: X.menuFor(sim, 'file', p), kind: 'ex-item', p, w: w.id }; return; }
        if (a === 'drag') {
          const to = info.to;
          const paths = d.sel.includes(p) ? d.sel.slice() : [p];
          if (!to) return;
          if (to === '♻') { for (const q of paths) if (st.fs[q]) F.deleteNode(sim, q); d.sel = []; return; }
          if (!st.fs[to] || st.fs[to].type !== 'dir' || paths.includes(to)) return;
          for (const q of paths) {
            if (!st.fs[q] || P(q) === to || to.startsWith(q + '/')) continue;
            const cross = q.startsWith('USB') !== to.startsWith('USB');
            const copy = cross || info.ctrl;
            const dest = F.copyNode(sim, q, to, !copy);
            sim.emit({ a: 'fs', op: copy ? 'copy' : 'move', path: dest, from: q, t: 'fs:' + dest, l: B(dest) });
          }
          d.sel = [];
          return;
        }
        return;
      }
      // 工具列
      const sel = d.sel.filter((q) => st.fs[q]);
      if (t === 'ex:cut' || t === 'ex:copy') { if (!sel.length) return need(sim); X.setClip(sim, t === 'ex:cut' ? 'cut' : 'copy', sel); return; }
      if (t === 'ex:paste') { if (!st.clip) { sim.toast('剪貼簿是空的', '要先「複製」或「剪下」檔案，才能貼上。', 'ℹ️'); return; } if (!st.fs[d.path]) return; const r = X.paste(sim, d.path); if (r) d.sel = r; return; }
      if (t === 'ex:delete') { if (!sel.length) return need(sim); for (const q of sel) F.deleteNode(sim, q); d.sel = []; return; }
      if (t === 'ex:rename') { if (sel.length !== 1) return need(sim); startRename(w, sim, sel[0]); return true; }
      if (t === 'ex:selall') { d.sel = itemsOf(w, sim); return; }
      if (t === 'ex:zip') { if (!sel.length) return need(sim); d.sel = [X.zip(sim, sel)]; return; }
      if (t === 'ex:unzip') { const z = X.extOf(d.path) === 'zip' ? d.path : sel.find((q) => X.extOf(q) === 'zip'); if (!z) { sim.toast('請先選取壓縮檔', '選一個 .zip 檔案再按解壓縮。', 'ℹ️'); return; } X.fileMenu(sim, 'ctx:unzip', z, { kind: 'ex-item' }); return; }
      if (t === 'ex:props') { if (!sel.length) return need(sim); X.fileMenu(sim, 'ctx:props', sel[0], { kind: 'ex-item' }); return; }
      if (t === 'ex:empty') { X.emptyRecycle(sim); return; }
      if (t === 'ex:restore') { const ix = d.sel.filter((x) => /^♻:/.test(x)).map((x) => Number(x.slice(2))).sort((a2, b2) => b2 - a2); if (!ix.length) return need(sim); for (const i of ix) X.restore(sim, i); d.sel = []; return; }
      if (t === 'ex:restore-all') { for (let i = st.recycle.length - 1; i >= 0; i--) X.restore(sim, i); d.sel = []; return; }
      return false;
    },
    key(w, k, sim) {
      const st = sim.st, d = w.d;
      if (d.rename) { if (k === 'enter') { finishRename(w, sim); return true; } if (k === 'esc') { d.rename = null; return true; } return false; }
      const sel = d.sel.filter((q) => st.fs[q]);
      if (k === 'ctrl+c' || k === 'ctrl+x') { if (!sel.length) return false; X.setClip(sim, k === 'ctrl+c' ? 'copy' : 'cut', sel); return true; }
      if (k === 'ctrl+v') { if (!st.clip || !st.fs[d.path]) return false; const r = X.paste(sim, d.path); if (r) d.sel = r; return true; }
      if (k === 'del') { if (d.path === '♻') return false; if (!sel.length) return false; for (const q of sel) F.deleteNode(sim, q); d.sel = []; return true; }
      if (k === 'f2') { if (sel.length !== 1) return false; startRename(w, sim, sel[0]); return true; }
      if (k === 'ctrl+a') { d.sel = itemsOf(w, sim); return true; }
      if (k === 'ctrl+z') { if (st.recycle.length) { X.restore(sim, st.recycle.length - 1); return true; } return false; }
      if (k === 'enter') { if (sel.length === 1) { const n = st.fs[sel[0]]; if (n.type === 'dir') go(w, sel[0]); else X.openFile(sim, sel[0]); return true; } return false; }
      if (k === 'backspace' || k === 'alt+left') { this.act(w, 'click', 'ex:back', {}, sim); return true; }
      if (k === 'alt+enter') { if (sel.length) { X.fileMenu(sim, 'ctx:props', sel[0], { kind: 'ex-item' }); return true; } return false; }
      if (k === 'ctrl+shift+n') { newItem(w, sim, 'folder'); return true; }
      return false;
    },
  };
  function pop(cls, items) {
    return '<div class="ex-drop ' + cls + '">' + items.map((x) => (x[0] === '-' ? '<hr>' : '<div class="mi"' + attr(x[0], '「' + x[1].replace(/^[●☑☐]\s*/, '') + '」') + '>' + esc(x[1]) + '</div>')).join('') + '</div>';
  }
  function need(sim) { sim.toast('請先選取', '先在清單中按一下要處理的檔案或資料夾。', 'ℹ️'); }
  function go(w, p) {
    if (w.d.path === p) return;
    w.d.hist.push(w.d.path); w.d.fwd = []; w.d.path = p; w.d.sel = []; w.d.drop = null; w.d.q = ''; w.d.rename = null;
  }
  function itemsOf(w, sim) {
    const st = sim.st, d = w.d;
    if (d.path === '♻') return st.recycle.map((r, i) => '♻:' + i);
    if (d.path === 'home') return ['桌面', '下載', '文件', '圖片'];
    if (d.path === 'thispc') return [];
    if (X.extOf(d.path) === 'zip') return [];
    let list = F.listDir(sim, d.path);
    if (d.q) list = Object.keys(st.fs).filter((p) => (p === d.path || p.startsWith(d.path + '/')) && p !== d.path && st.fs[p].name.includes(d.q) && (st.set.showHidden || !st.fs[p].hidden));
    return list;
  }
  function itemHtml(sim, w, p, name, ic, sub, extra) {
    const st = sim.st, d = w.d;
    const n = st.fs[p] || {};
    const sel = d.sel.includes(p) ? ' sel' : '';
    const cut = st.clip && st.clip.op === 'cut' && st.clip.paths.includes(p) ? ' cutting' : '';
    const ren = d.rename === p;
    const isDir = n.type === 'dir';
    return '<div class="ex-item' + sel + cut + (n.hidden ? ' ghost' : '') + '"' + attr('ex:item:' + p, '「' + name + '」') + (extra || ' data-drag="1"') + (isDir ? ' data-drop="' + esc(p) + '"' : '') + '>' +
      '<span class="gl">' + ic + '</span>' + (ren ? '<input class="ren"' + attr('ex:rename-input', '名稱輸入框') + ' value="' + esc(d.renameVal != null ? d.renameVal : n.name) + '">' : '<span class="nm">' + esc(name) + '</span>') + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  }
  function listHtml(w, sim) {
    const st = sim.st, d = w.d;
    if (d.path === 'thispc') {
      let h = '<div class="ex-sec">資料夾</div><div class="ex-grid">';
      for (const [p, ic, n] of NAV.slice(1, 7)) h += itemHtml(sim, w, p, n, ic, '', ' ');
      h += '</div><div class="ex-sec">裝置和磁碟機</div><div class="ex-drives">';
      h += '<div class="drive"' + attr('ex:item:C', '本機磁碟 (C:)') + '><span class="gl">🖴</span><div><b>本機磁碟 (C:)</b><div class="bar"><i style="width:' + (st.set.cleaned ? 52 : 71) + '%"></i></div><small>' + (st.set.cleaned ? '122' : '74') + ' GB 可用，共 256 GB</small></div></div>';
      if (st.fs.USB) h += '<div class="drive"' + attr('ex:item:USB', '「USB 隨身碟 (E:)」') + ' data-drop="USB"><span class="gl">💾</span><div><b>USB 隨身碟 (E:)</b><div class="bar"><i style="width:12%"></i></div><small>28.1 GB 可用，共 32 GB</small></div></div>';
      return h + '</div>';
    }
    if (d.path === 'home') {
      let h = '<div class="ex-sec">快速存取</div><div class="ex-grid">';
      for (const [p, ic, n] of NAV.slice(1, 7)) h += itemHtml(sim, w, p, n, ic, '已釘選', ' data-drop="' + p + '"');
      h += '</div><div class="ex-sec">最近使用的檔案</div><div class="ex-rows">';
      for (const p of Object.keys(st.fs).filter((q) => st.fs[q].type !== 'dir' && !st.fs[q].hidden).slice(0, 6)) h += '<div class="row"' + attr('ex:item:' + p, '「' + B(p) + '」') + '>' + X.iconOf(st.fs[p]) + ' ' + esc(X.dispName(sim, p)) + '<small>' + esc(P(p)) + '</small></div>';
      return h + '</div>';
    }
    if (d.path === '♻') {
      if (!st.recycle.length) return '<div class="ex-empty">資源回收筒是空的</div>';
      let h = '<div class="ex-rows bin"><div class="row head"><span>名稱</span><small>原始位置</small><small>刪除日期</small></div>';
      st.recycle.forEach((r, i) => {
        const p = '♻:' + i;
        h += '<div class="row' + (d.sel.includes(p) ? ' sel' : '') + '"' + attr('ex:item:' + p, '資源回收筒裡的「' + r.name + '」') + '>' + X.iconOf(r.items[0][1]) + ' ' + esc(r.name) + '<small>' + esc(P(r.from) || '使用者') + '</small><small>' + esc(r.at) + '</small></div>';
      });
      return h + '</div>';
    }
    if (X.extOf(d.path) === 'zip') {
      const n = st.fs[d.path] || {};
      let h = '<div class="zip-banner">🗜️ 這是壓縮檔，裡面的檔案要先解壓縮才能編輯。 ' + btn('ex:unzip', '解壓縮全部', '解壓縮全部', 'primary nofocus') + '</div><div class="ex-grid">';
      for (const f of n.zip || []) h += itemHtml(sim, w, 'zip:' + f, f, X.iconOf({ name: f, type: 'file' }), '', ' ');
      return h + '</div>';
    }
    const items = itemsOf(w, sim);
    if (!items.length) return '<div class="ex-empty">' + (d.q ? '沒有符合「' + esc(d.q) + '」的項目' : '這個資料夾是空的') + '</div>';
    if (d.view === 'details') {
      let h = '<div class="ex-rows"><div class="row head"><span>名稱</span><small>修改日期</small><small>類型</small><small>大小</small></div>';
      for (const p of items) {
        const n = st.fs[p];
        h += '<div class="row ex-item' + (d.sel.includes(p) ? ' sel' : '') + (n.hidden ? ' ghost' : '') + '"' + attr('ex:item:' + p, '「' + X.dispName(sim, p) + '」') + ' data-drag="1"' + (n.type === 'dir' ? ' data-drop="' + esc(p) + '"' : '') + '><span class="gl">' + X.iconOf(n) + '</span>' +
          (d.rename === p ? '<input class="ren"' + attr('ex:rename-input', '名稱輸入框') + ' value="' + esc(d.renameVal != null ? d.renameVal : n.name) + '">' : esc(X.dispName(sim, p))) +
          '<small>' + esc(n.mtime) + '</small><small>' + esc(X.typeName(n)) + '</small><small>' + (n.type === 'dir' ? '' : (n.size || 1).toLocaleString() + ' KB') + '</small></div>';
      }
      return h + '</div>';
    }
    return '<div class="ex-grid">' + items.map((p) => itemHtml(sim, w, p, X.dispName(sim, p), X.iconOf(st.fs[p]), d.q ? esc(P(p)) : '')).join('') + '</div>';
  }
  function newItem(w, sim, kind) {
    const d = w.d;
    if (!sim.st.fs[d.path] || sim.st.fs[d.path].type !== 'dir') { sim.toast('這裡不能新增', '請先到「文件」「桌面」等資料夾裡面再新增。', 'ℹ️'); d.drop = null; return; }
    const name = F.uniqueName(sim, d.path, kind === 'folder' ? '新增資料夾' : kind === 'txt' ? '新文字文件.txt' : '新文書文件.docx');
    const p = d.path + '/' + name;
    if (kind === 'folder') F.mkdir(sim, p); else F.writeFile(sim, p, '');
    sim.emit({ a: 'fs', op: 'create', path: p, t: 'fs:' + p, l: name });
    d.drop = null; d.sel = [p];
    startRename(w, sim, p);
  }
  function startRename(w, sim, p) {
    const n = sim.st.fs[p];
    w.d.rename = p;
    w.d.renameVal = n.type === 'dir' || sim.st.set.showExt ? n.name : n.name.replace(/\.[^.]+$/, '');
    sim.render();
    const el = sim.find('ex:rename-input');
    if (el) { el.focus(); el.select(); }
  }
  function finishRename(w, sim) {
    const d = w.d;
    if (!d.rename) return;
    const p = d.rename;
    const el = sim.find('ex:rename-input');
    const v = String(el ? el.value : d.renameVal || '').trim();
    d.rename = null; d.renameVal = null;
    if (!v) return;
    const dest = X.renameNode(sim, p, v);
    d.sel = [dest];
  }
  // 檔案總管裡空白處右鍵選單的「新增」「貼上」「檢視」
  const oldFileMenu = X.fileMenu;
  X.fileMenu = function (sim, t, p, M) {
    if (M && M.kind === 'ex-blank') {
      const w = sim.st.wins.find((x) => x.id === M.w) || sim.win('explorer');
      let m;
      if ((m = /^ctx:new:(\w+)$/.exec(t))) { newItem(w, sim, m[1]); return true; }
      if (t === 'ctx:paste') { const r = X.paste(sim, w.d.path); if (r) w.d.sel = r; return true; }
      return true;
    }
    if (M && M.kind === 'bin-item') {
      if (t === 'ctx:restore') X.restore(sim, p);
      if (t === 'ctx:purge') { sim.st.recycle.splice(p, 1); sim.emit({ a: 'fs', op: 'purge', t: 'fs:purge', l: '永久刪除' }); }
      const w = sim.win('explorer'); if (w) w.d.sel = [];
      return true;
    }
    if (M && M.kind === 'ex-item' && t === 'ctx:paste') { X.paste(sim, p); return true; }
    if (M && M.kind === 'ex-item' && t === 'ctx:open') { const n = sim.st.fs[p]; const w = sim.st.wins.find((x) => x.id === M.w); if (n && w && (n.type === 'dir' || X.extOf(p) === 'zip')) { go(w, p); return true; } }
    return oldFileMenu(sim, t, p, M);
  };
  // 讓核心的右鍵選單處理也認得檔案總管空白處、資源回收筒項目
  const coreAct = X._act;

  // ================================================================ 另存新檔／開啟 對話框（記事本、文書處理共用）
  X.dialogs.saveas = function (d, sim) {
    const st = sim.st;
    let h = '<div class="sv"><div class="sv-nav">';
    for (const [p, ic, n] of NAV.slice(1, 7).concat(st.fs.USB ? [['USB', '💾', 'USB 隨身碟 (E:)']] : [])) h += '<div class="nv' + (d.dir === p || d.dir.startsWith(p + '/') ? ' on' : '') + '"' + attr('sv:loc:' + p, '左邊的「' + n + '」') + '>' + ic + ' ' + n + '</div>';
    h += '</div><div class="sv-list"><div class="muted small">' + esc(d.dir.replace(/\//g, ' › ')) + '</div>';
    for (const p of F.listDir(sim, d.dir)) {
      const n = st.fs[p];
      h += '<div class="row"' + attr('sv:item:' + p, '「' + n.name + '」') + '>' + X.iconOf(n) + ' ' + esc(n.name) + '</div>';
    }
    h += '</div></div>';
    if (d.mode === 'open') h += '<div class="sv-row">檔案名稱：<input class="wide"' + attr('sv:name', '檔案名稱輸入框') + ' value="' + esc(d.name || '') + '"></div><div class="dlg-acts">' + btn('sv:ok', '開啟', '開啟', 'primary') + btn('dlg:close', '取消', '取消') + '</div>';
    else h += '<div class="sv-row">檔案名稱：<input class="wide"' + attr('sv:name', '檔案名稱輸入框') + ' value="' + esc(d.name || '') + '"></div><div class="sv-row">存檔類型：<span>' + (d.ext === 'txt' ? '文字文件 (*.txt)' : '文書文件 (*.docx)') + '</span></div><div class="dlg-acts">' + btn('sv:ok', '存檔', '存檔', 'primary') + btn('dlg:close', '取消', '取消') + '</div>';
    return h;
  };
  function saveDlgAct(d, a, t, info, sim) {
    const st = sim.st;
    let m;
    if ((m = /^sv:loc:(.+)$/.exec(t))) { d.dir = m[1]; return true; }
    if ((m = /^sv:item:(.+)$/.exec(t))) {
      const n = st.fs[m[1]];
      if (n.type === 'dir') { if (a === 'dblclick' || a === 'click') d.dir = m[1]; return true; }
      d.name = n.name;
      if (a === 'dblclick' && d.mode === 'open') return saveDlgAct(d, 'click', 'sv:ok', {}, sim);
      return true;
    }
    if (t === 'sv:name') { if (a === 'input') d.name = info.value; return true; }
    if (t === 'sv:ok') {
      const w = st.wins.find((x) => x.id === d.win);
      let name = String(d.name || '').trim();
      if (!name) { sim.toast('請輸入檔案名稱', '', '⚠️'); return true; }
      if (d.mode === 'open') {
        const p = d.dir + '/' + name;
        if (!st.fs[p]) { sim.toast('找不到檔案', name, '⚠️'); return true; }
        st.ui.dlg = null;
        if (w) A[w.app].load(w, p, sim);
        return true;
      }
      if (/[\\/:*?"<>|]/.test(name)) { sim.toast('名稱不能包含下列字元', '\\ / : * ? " < > |', '⚠️'); return true; }
      if (!name.toLowerCase().endsWith('.' + d.ext)) name += '.' + d.ext;
      const p = d.dir + '/' + name;
      st.ui.dlg = null;
      if (w) A[w.app].saveTo(w, p, sim);
      if (d.thenClose && w) X.closeWin(sim, w);
      if (d.thenPower) X.doPower(sim, d.thenPower);
      return true;
    }
    return false;
  }
  function askSave(w, sim, thenClose) {
    sim.st.ui.dlg = { app: w.app, kind: 'asksave', title: A[w.app].name, win: w.id, thenClose };
  }
  X.dialogs.asksave = function (d, sim) {
    const w = sim.st.wins.find((x) => x.id === d.win);
    return '<p>要儲存對「' + esc(w && w.d.file ? B(w.d.file) : '未命名') + '」所做的變更嗎？</p><div class="dlg-acts">' + btn('ask:save', '儲存', '儲存', 'primary') + btn('ask:nosave', '不要儲存', '不要儲存') + btn('dlg:close', '取消', '取消') + '</div>';
  };
  function askAct(d, a, t, info, sim) {
    const w = sim.st.wins.find((x) => x.id === d.win);
    if (t === 'ask:save') { sim.st.ui.dlg = null; if (w) { if (w.d.file) { A[w.app].saveTo(w, w.d.file, sim); X.closeWin(sim, w); } else openSaveAs(w, sim, true); } return true; }
    if (t === 'ask:nosave') { sim.st.ui.dlg = null; if (w) { sim.emit({ a: 'nosave', t: 'ask:nosave', l: '不要儲存', app: w.app }); X.closeWin(sim, w); } return true; }
    return false;
  }
  function openSaveAs(w, sim, thenClose) {
    const ext = w.app === 'notepad' ? 'txt' : 'docx';
    sim.st.ui.dlg = { app: w.app, kind: 'saveas', title: '另存新檔', w: 640, win: w.id, dir: w.d.file ? P(w.d.file) : '文件', name: w.d.file ? B(w.d.file) : (ext === 'txt' ? '*.txt' : '文件1.docx'), ext, thenClose };
    if (sim.st.ui.dlg.name === '*.txt') sim.st.ui.dlg.name = '';
  }

  // ================================================================ 記事本
  A.notepad = {
    name: '記事本', icon: '🗒️', size: [720, 460], kw: 'notepad 文字',
    init(w, data, sim) { w.d = { file: null, text: '', saved: '', menu: null }; if (data.file) this.load(w, data.file, sim); if (data.text != null) w.d.text = data.text; },
    title(w) { return (w.d.text !== w.d.saved ? '*' : '') + (w.d.file ? B(w.d.file) : '未命名') + ' - 記事本'; },
    owns: (t) => /^np:/.test(t),
    load(w, p, sim) { w.d.file = p; w.d.text = sim.st.fs[p] ? sim.st.fs[p].text || '' : ''; w.d.saved = w.d.text; },
    saveTo(w, p, sim) { F.writeFile(sim, p, w.d.text); w.d.file = p; w.d.saved = w.d.text; sim.emit({ a: 'fs', op: 'save', path: p, t: 'fs:' + p, l: B(p), app: 'notepad' }); },
    dirty: (w) => w.d.text !== w.d.saved && w.d.text !== '',
    render(w) {
      const d = w.d;
      let h = '<div class="np-menu">' + btn('np:menu:file', '「檔案」選單', '檔案', 'nofocus') + btn('np:menu:edit', '「編輯」選單', '編輯', 'nofocus') + btn('np:menu:view', '「檢視」選單', '檢視', 'nofocus') + '</div>';
      if (d.menu === 'file') h += pop('np-drop', [['np:new', '新增　　Ctrl+N'], ['np:open', '開啟…　Ctrl+O'], ['np:save', '儲存　　Ctrl+S'], ['np:saveas', '另存新檔…'], ['-'], ['np:print', '列印…　Ctrl+P'], ['-'], ['np:exit', '結束']]);
      if (d.menu === 'edit') h += pop('np-drop e', [['np:undo', '復原　Ctrl+Z'], ['-'], ['np:cut', '剪下　Ctrl+X'], ['np:copy', '複製　Ctrl+C'], ['np:paste', '貼上　Ctrl+V'], ['np:selall', '全選　Ctrl+A'], ['np:time', '時間/日期　F5']]);
      if (d.menu === 'view') h += pop('np-drop v', [['np:zoomin', '放大'], ['np:zoomout', '縮小'], ['np:wrap', '自動換行']]);
      h += '<textarea class="np-text" spellcheck="false" style="font-size:' + (d.zoom || 15) + 'px"' + attr('np:text', '記事本的文字區') + '>' + esc(d.text) + '</textarea>';
      const lines = d.text.split('\n').length;
      return h + '<div class="np-status">共 ' + lines + ' 行　｜　' + d.text.length + ' 個字元　｜　UTF-8' + (w.d.file ? '　｜　' + esc(w.d.file) : '') + '</div>';
    },
    act(w, a, t, info, sim) {
      const d = w.d;
      let m;
      if (t === 'np:text') { if (a === 'input') { const was = d.text !== d.saved; d.text = info.value; if (was !== (d.text !== d.saved)) { const tt = sim.box.querySelector('.app-notepad .w-tt'); if (tt) tt.textContent = this.title(w); } return true; } d.menu = null; return a === 'click' ? undefined : true; }
      if ((m = /^np:menu:(\w+)$/.exec(t))) { d.menu = d.menu === m[1] ? null : m[1]; return; }
      d.menu = null;
      if (t === 'np:new') { if (this.dirty(w)) { askSave(w, sim, false); return; } d.file = null; d.text = ''; d.saved = ''; return; }
      if (t === 'np:open') { sim.st.ui.dlg = { app: 'notepad', kind: 'saveas', mode: 'open', title: '開啟', w: 640, win: w.id, dir: '文件', name: '', ext: 'txt' }; return; }
      if (t === 'np:save') { if (d.file) this.saveTo(w, d.file, sim); else openSaveAs(w, sim); return; }
      if (t === 'np:saveas') { openSaveAs(w, sim); return; }
      if (t === 'np:exit') { if (this.beforeClose(w, sim) !== false) X.closeWin(sim, w); return; }
      if (t === 'np:print') { sim.st.ui.dlg = { kind: 'print', title: '列印', app: 'notepad', win: w.id }; return; }
      if (t === 'np:selall') { setTimeout(() => { const el = sim.find('np:text'); if (el) { el.focus(); el.select(); } }, 0); return; }
      if (t === 'np:time') { d.text += new Date().toLocaleString('zh-TW'); return; }
      if (t === 'np:zoomin') { d.zoom = (d.zoom || 15) + 3; return; }
      if (t === 'np:zoomout') { d.zoom = Math.max(10, (d.zoom || 15) - 3); return; }
      if (t === 'np:cut' || t === 'np:copy' || t === 'np:paste' || t === 'np:undo' || t === 'np:wrap') { sim.toast('請用鍵盤快速鍵', '在文字區選取文字後，用 Ctrl+C 複製、Ctrl+X 剪下、Ctrl+V 貼上、Ctrl+Z 復原。', '⌨️'); return; }
      return false;
    },
    key(w, k, sim) {
      if (k === 'ctrl+s') { this.act(w, 'click', 'np:save', {}, sim); return true; }
      if (k === 'ctrl+n') { this.act(w, 'click', 'np:new', {}, sim); return true; }
      if (k === 'ctrl+o') { this.act(w, 'click', 'np:open', {}, sim); return true; }
      if (k === 'ctrl+p') { this.act(w, 'click', 'np:print', {}, sim); return true; }
      if (k === 'f5') { this.act(w, 'click', 'np:time', {}, sim); return true; }
      return false;
    },
    beforeClose(w, sim) { if (this.dirty(w)) { askSave(w, sim, true); return false; } return true; },
    dlgAct(d, a, t, info, sim) {
      if (d.kind === 'saveas') return saveDlgAct(d, a, t, info, sim);
      if (d.kind === 'asksave') return askAct(d, a, t, info, sim);
      if (d.kind === 'print') return printAct(d, a, t, info, sim);
      return false;
    },
  };
  X.dialogs.print = function (d, sim) {
    return '<div class="sv-row">印表機：<select' + attr('pr:printer', '印表機選單') + '><option>Microsoft Print to PDF</option><option>辦公室彩色印表機</option></select></div><div class="sv-row">份數：<input type="number" min="1" max="9" value="1"' + attr('pr:copies', '份數') + '></div>' +
      '<div class="dlg-acts">' + btn('pr:ok', '列印', '列印', 'primary') + btn('dlg:close', '取消', '取消') + '</div>';
  };
  function printAct(d, a, t, info, sim) {
    if (t === 'pr:printer') { if (a === 'set') d.printer = info.value; return true; }
    if (t === 'pr:copies') return true;
    if (t === 'pr:ok') {
      const w = sim.st.wins.find((x) => x.id === d.win);
      sim.st.ui.dlg = null;
      if ((d.printer || 'Microsoft Print to PDF') === 'Microsoft Print to PDF') {
        const base = w && w.d.file ? B(w.d.file).replace(/\.[^.]+$/, '') : '未命名';
        const p = '文件/' + F.uniqueName(sim, '文件', base + '.pdf');
        F.writeFile(sim, p, '');
        sim.emit({ a: 'fs', op: 'print', path: p, t: 'fs:' + p, l: B(p) });
        sim.toast('已存成 PDF', '存到「文件」：' + B(p), '🖨️');
      } else { sim.emit({ a: 'print', t: 'print:paper', l: '列印到印表機' }); sim.toast('已傳送到印表機', '辦公室彩色印表機：1 份', '🖨️'); }
      return true;
    }
    return false;
  }

  // ================================================================ 文書處理（簡易 Word）
  A.writer = {
    name: '文書處理', icon: '📝', size: [880, 540], kw: 'word 文書 文件',
    init(w, data, sim) { w.d = { file: null, html: '', saved: '', menu: null }; if (data.file) this.load(w, data.file, sim); },
    title(w) { return (w.d.html !== w.d.saved ? '*' : '') + (w.d.file ? B(w.d.file) : '文件1') + ' - 文書處理'; },
    owns: (t) => /^wr:/.test(t),
    load(w, p, sim) { w.d.file = p; w.d.html = sim.st.fs[p] ? sim.st.fs[p].text || '' : ''; w.d.saved = w.d.html; },
    saveTo(w, p, sim) { F.writeFile(sim, p, w.d.html); w.d.file = p; w.d.saved = w.d.html; sim.emit({ a: 'fs', op: 'save', path: p, t: 'fs:' + p, l: B(p), app: 'writer' }); },
    dirty: (w) => w.d.html !== w.d.saved && w.d.html !== '',
    render(w) {
      const d = w.d;
      let h = '<div class="wr-tb">' + btn('wr:menu:file', '「檔案」', '檔案', 'nofocus') + '<span class="sep"></span>' +
        btn('wr:bold', '粗體（B）', '<b>B</b>', 'nofocus ic') + btn('wr:italic', '斜體（I）', '<i>I</i>', 'nofocus ic') + btn('wr:underline', '底線（U）', '<u>U</u>', 'nofocus ic') + '<span class="sep"></span>' +
        btn('wr:big', '放大字型（A↑）', 'A↑', 'nofocus ic') + btn('wr:small', '縮小字型（A↓）', 'A↓', 'nofocus ic') + btn('wr:red', '字型色彩（紅色）', '<span style="color:#d22">A</span>', 'nofocus ic') + '<span class="sep"></span>' +
        btn('wr:left', '靠左對齊', '⯇≡', 'nofocus ic') + btn('wr:center', '置中', '≡', 'nofocus ic') + btn('wr:right', '靠右對齊', '≡⯈', 'nofocus ic') + '</div>';
      if (d.menu === 'file') h += pop('np-drop', [['wr:new', '新增空白文件'], ['wr:open', '開啟…'], ['wr:save', '儲存　Ctrl+S'], ['wr:saveas', '另存新檔…'], ['wr:print', '列印／另存 PDF…']]);
      return h + '<div class="wr-page"><div class="wr-text" contenteditable="true" spellcheck="false"' + attr('wr:text', '文件的編輯區') + '></div></div>';
    },
    after(w, sim) {
      const el = sim.box.querySelector('.app-writer [data-t="wr:text"]');
      if (el && el.innerHTML !== w.d.html && document.activeElement !== el) el.innerHTML = w.d.html;
    },
    act(w, a, t, info, sim) {
      const d = w.d;
      const el = () => sim.box.querySelector('.app-writer [data-t="wr:text"]');
      const sync = () => { const e = el(); if (e) { d.html = e.innerHTML; } };
      if (t === 'wr:text') { if (a === 'input') { d.html = info.value; const tt = sim.box.querySelector('.app-writer .w-tt'); if (tt) tt.textContent = this.title(w); return true; } if (a === 'select') return true; d.menu = null; return true; }
      if (t === 'wr:menu:file') { d.menu = d.menu === 'file' ? null : 'file'; return; }
      d.menu = null;
      const cmd = { 'wr:bold': ['bold'], 'wr:italic': ['italic'], 'wr:underline': ['underline'], 'wr:big': ['fontSize', '6'], 'wr:small': ['fontSize', '2'], 'wr:red': ['foreColor', '#d22222'], 'wr:left': ['justifyLeft'], 'wr:center': ['justifyCenter'], 'wr:right': ['justifyRight'] }[t];
      if (cmd) {
        const e = el();
        const sel = window.getSelection();
        if (!e || !sel.rangeCount || !e.contains(sel.anchorNode) || (sel.isCollapsed && !/justify/.test(cmd[0]))) { sim.toast('請先選取文字', '用滑鼠在文字上按住左鍵拖曳（反白），再按這個按鈕。', 'ℹ️'); sim.emit({ a: 'nosel', t, l: '沒有先選取文字' }); return true; }
        document.execCommand('styleWithCSS', false, false);
        document.execCommand(cmd[0], false, cmd[1] || null);
        sync();
        const tt = sim.box.querySelector('.app-writer .w-tt'); if (tt) tt.textContent = this.title(w);
        return true;
      }
      if (t === 'wr:new') { if (this.dirty(w)) { askSave(w, sim, false); return; } d.file = null; d.html = ''; d.saved = ''; const e = el(); if (e) e.innerHTML = ''; return; }
      if (t === 'wr:open') { sim.st.ui.dlg = { app: 'writer', kind: 'saveas', mode: 'open', title: '開啟', w: 640, win: w.id, dir: '文件', name: '', ext: 'docx' }; return; }
      if (t === 'wr:save') { sync(); if (d.file) this.saveTo(w, d.file, sim); else openSaveAs(w, sim); return; }
      if (t === 'wr:saveas') { sync(); openSaveAs(w, sim); return; }
      if (t === 'wr:print') { sync(); sim.st.ui.dlg = { kind: 'print', title: '列印', app: 'writer', win: w.id }; return; }
      return false;
    },
    key(w, k, sim) { if (k === 'ctrl+s') { this.act(w, 'click', 'wr:save', {}, sim); return true; } return false; },
    beforeClose(w, sim) { if (this.dirty(w)) { askSave(w, sim, true); return false; } return true; },
    dlgAct(d, a, t, info, sim) { return A.notepad.dlgAct(d, a, t, info, sim); },
  };

  // ================================================================ 設定
  const SNAV = [['system', '🖥️', '系統'], ['bluetooth', '🔷', '藍牙與裝置'], ['network', '📶', '網路和網際網路'], ['personal', '🎨', '個人化'], ['apps', '📦', '應用程式'], ['accounts', '👤', '帳戶'], ['time', '🕒', '時間與語言'], ['access', '♿', '協助工具'], ['privacy', '🛡️', '隱私權與安全性'], ['update', '🔄', 'Windows Update']];
  const SUB = { display: 'system', sound: 'system', power: 'system', storage: 'system', mouse: 'bluetooth', wifi: 'network', netprops: 'network', background: 'personal', colors: 'personal', taskbar: 'personal', installed: 'apps', others: 'accounts', datetime: 'time' };
  const SUBNAME = { display: '顯示器', sound: '音效', power: '電源與電池', storage: '儲存體', mouse: '滑鼠', wifi: 'Wi-Fi', netprops: '網路內容', background: '背景', colors: '色彩', taskbar: '工作列', installed: '已安裝的應用程式', others: '其他使用者', datetime: '日期和時間' };
  const card = (t, ic, n, sub) => '<div class="s-card"' + attr(t, '「' + n + '」') + '><span>' + ic + '</span><div><b>' + esc(n) + '</b><small>' + esc(sub || '') + '</small></div><i>›</i></div>';
  const tog = (t, l, on) => '<label class="s-tog' + (on ? ' on' : '') + '"' + attr(t, l + '開關') + '><i></i>' + (on ? '開啟' : '關閉') + '</label>';
  const sel = (t, l, v, opts) => '<select' + attr(t, l + '下拉選單') + '>' + opts.map((o) => '<option' + (String(o) === String(v) ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
  const row = (name, sub, ctl) => '<div class="s-row"><div><b>' + esc(name) + '</b><small>' + esc(sub || '') + '</small></div>' + ctl + '</div>';
  A.settings = {
    name: '設定', icon: '⚙️', size: [940, 580], single: true, kw: '控制台 設定 setting',
    init(w, data) { w.d = { page: data.page || 'system', dlg: null }; if (data.page === 'bluetooth' || data.page === 'background') w.d.page = data.page; },
    reopen(w, data) { if (data.page) w.d.page = data.page; },
    title: () => '設定',
    owns: (t) => /^set:/.test(t),
    render(w, sim) {
      const st = sim.st, s = st.set, pg = w.d.page;
      const top = SUB[pg] || pg;
      let h = '<div class="s-wrap"><div class="s-nav"><div class="s-user"><span class="avatar">👤</span><div><b>' + esc(st.userName) + '</b><small>本機帳戶</small></div></div><input placeholder="🔍 尋找設定"' + attr('set:find', '尋找設定') + '>';
      for (const [p, ic, n] of SNAV) h += '<div class="nv' + (top === p ? ' on' : '') + '"' + attr('set:nav:' + p, '左邊的「' + n + '」') + '>' + ic + ' ' + n + '</div>';
      h += '</div><div class="s-page"><h2>' + esc(SUB[pg] ? (SNAV.find((x) => x[0] === SUB[pg]) || [])[2] + ' › ' + SUBNAME[pg] : (SNAV.find((x) => x[0] === pg) || [0, 0, '設定'])[2]) + '</h2>';
      h += settingsPage(w, sim, pg, s, st) + '</div></div>';
      return h;
    },
    act(w, a, t, info, sim) { return settingsAct(w, a, t, info, sim); },
    dlgAct(d, a, t, info, sim) { return settingsDlg(d, a, t, info, sim); },
  };
  function settingsPage(w, sim, pg, s, st) {
    switch (pg) {
      case 'system': return '<div class="s-hero">' + (st.device === 'laptop' ? '💻' : '🖥️') + '<div><b>' + (st.device === 'laptop' ? '小柯筆電 14' : '小柯桌上型電腦') + '</b><small>Windows 11 家用版 ・ 練習用虛擬電腦</small></div></div>' + card('set:go:display', '🖥️', '顯示器', '亮度、夜間光線、縮放、解析度') + card('set:go:sound', '🔊', '音效', '音量、輸出') + card('set:go:power', '🔋', '電源' + (st.device === 'laptop' ? '與電池' : ''), '螢幕與睡眠、省電') + card('set:go:storage', '🗄️', '儲存體', '磁碟空間、暫存檔案');
      case 'display': return row('亮度', st.device === 'laptop' ? '調整內建螢幕的亮度' : '外接螢幕通常也能用螢幕下方的按鈕調整', '<input type="range" min="0" max="100" value="' + s.brightness + '"' + attr('set:brightness', '亮度滑桿') + '>') + row('夜間光線', '晚上使用較暖的色彩，減少藍光', tog('set:night', '夜間光線', s.night)) +
        '<h3>縮放與配置</h3>' + row('縮放比例', '變更文字、應用程式與其他項目的大小（建議值 125%）', sel('set:scale', '縮放比例', s.scale + '%', ['100%', '125%', '150%', '175%'])) + row('顯示器解析度', '建議值 1920 × 1080', sel('set:res', '顯示器解析度', s.res, ['1920 × 1080', '1600 × 900', '1366 × 768', '1280 × 720'])) + row('顯示方向', '', sel('set:orient', '顯示方向', s.orient, ['橫向', '直向', '橫向（翻轉）', '直向（翻轉）'])) +
        row('多部顯示器', '接上投影機或第二台螢幕後，按「偵測」或用 ⊞＋P 選投影方式', btn('set:detect', '偵測', '偵測'));
      case 'sound': return row('音量', '', '<input type="range" min="0" max="100" value="' + s.volume + '"' + attr('set:volume', '音量滑桿') + '>') + row('靜音', '', tog('set:mute', '靜音', s.mute)) + row('輸出裝置', '', sel('set:out', '輸出裝置', '喇叭', ['喇叭', '耳機', '螢幕內建喇叭']));
      case 'power': return row('螢幕關閉時間', '閒置多久後關閉螢幕', sel('set:screenOff', '螢幕關閉時間', s.screenOff || '5 分鐘', ['1 分鐘', '5 分鐘', '10 分鐘', '30 分鐘', '永不'])) + row('睡眠時間', '閒置多久後進入睡眠', sel('set:sleepAfter', '睡眠時間', s.sleepAfter || '15 分鐘', ['5 分鐘', '15 分鐘', '30 分鐘', '1 小時', '永不'])) + (st.device === 'laptop' ? row('省電模式', '電池剩 20% 時自動開啟', tog('set:saver', '省電模式', s.saver)) : '');
      case 'storage': return '<div class="s-stor"><b>本機磁碟 (C:)</b><div class="bar"><i style="width:' + (s.cleaned ? 52 : 71) + '%"></i></div><small>已使用 ' + (s.cleaned ? '134' : '182') + ' GB，共 256 GB</small></div>' + row('暫存檔案', s.cleaned ? '已清理' : '48.3 GB 可以清除（暫存檔、下載的更新、縮圖快取）', btn('set:cleanup', '「移除暫存檔案」按鈕', s.cleaned ? '已清理 ✔' : '移除檔案')) + row('儲存體感知', '自動清除暫存檔並管理本機雲端內容', tog('set:sense', '儲存體感知', s.sense));
      case 'bluetooth': {
        let h = row('藍牙', '開啟後才能連接藍牙滑鼠、耳機、手機', tog('set:bt', '藍牙', s.bt)) + row('新增裝置', '', btn('set:bt:add', '「新增裝置」按鈕', '＋ 新增裝置'));
        h += '<h3>我的裝置</h3>';
        for (const n of s.btDevices) h += row('🔷 ' + n, '已連線', btn('set:bt:remove:' + n, '「' + n + '」的移除按鈕', '移除裝置'));
        if (!s.btDevices.length) h += '<p class="muted">還沒有配對的藍牙裝置。</p>';
        return h + card('set:go:mouse', '🖱️', '滑鼠', '主要按鈕、游標速度、滾動') + card('set:printers', '🖨️', '印表機與掃描器', '辦公室彩色印表機');
      }
      case 'mouse': return row('主要滑鼠按鈕', '慣用左手的人可以改成「右」', sel('set:primary', '主要滑鼠按鈕', s.primary === 'left' ? '左' : '右', ['左', '右'])) + row('滑鼠指標速度', '', '<input type="range" min="1" max="20" value="' + s.speed + '"' + attr('set:speed', '滑鼠指標速度滑桿') + '>') + row('每次要捲動的行數', '轉一格滾輪捲動幾行', sel('set:wheel', '捲動行數', s.wheel, [1, 3, 5, 10]));
      case 'network': return '<div class="s-hero">' + (s.wifi && s.wifiNet && !s.airplane ? '📶<div><b>' + esc(s.wifiNet) + '</b><small>已連線，安全</small></div>' : '🌐<div><b>未連線</b><small>' + (s.airplane ? '飛航模式已開啟' : '請連線到 Wi-Fi') + '</small></div>') + '</div>' + row('Wi-Fi', '', tog('set:wifi', 'Wi-Fi', s.wifi && !s.airplane)) + row('飛航模式', '關閉所有無線通訊', tog('set:airplane', '飛航模式', s.airplane)) + card('set:go:wifi', '📶', 'Wi-Fi', '管理已知的網路') + card('set:go:netprops', 'ℹ️', '內容', '查看 IP 位址');
      case 'wifi': return row('Wi-Fi', '', tog('set:wifi', 'Wi-Fi', s.wifi && !s.airplane)) + '<p class="muted">要連線到新的網路：按工作列右下角的網路圖示 → Wi-Fi 旁的「›」→ 選網路 → 連線。</p>' + row('已知的網路', s.wifiNet || '無', '');
      case 'netprops': return s.wifi && s.wifiNet && !s.airplane ? row('SSID（網路名稱）', '', '<b>' + esc(s.wifiNet) + '</b>') + row('IPv4 位址', '', '<b' + attr('set:ip', 'IPv4 位址') + '>' + esc(st.net.ip) + '</b>') + row('IPv4 DNS 伺服器', '', '<b>192.168.1.1</b>') + row('實體位址 (MAC)', '', '<b>3C-A9-F4-12-8B-7E</b>') : '<p>目前沒有連線，沒有 IP 位址。</p>';
      case 'personal': return '<div class="s-prev" style="background:' + X.WALL[s.wallpaper] + '"><div class="pv-tb"></div></div>' + card('set:go:background', '🖼️', '背景', '圖片、純色、投影片放映') + card('set:go:colors', '🎨', '色彩', '淺色／深色模式') + card('set:go:taskbar', '▭', '工作列', '對齊方式、工作列項目') + card('set:lockscreen', '🔒', '鎖定畫面', '鎖定畫面圖片');
      case 'background': return '<div class="s-prev" style="background:' + X.WALL[s.wallpaper] + '"><div class="pv-tb"></div></div><h3>選擇圖片</h3><div class="s-walls">' + Object.keys(X.WALL_NAMES).map((k) => '<div class="wall' + (s.wallpaper === k ? ' on' : '') + '" style="background:' + X.WALL[k] + '"' + attr('set:wall:' + k, '「' + X.WALL_NAMES[k] + '」背景圖片') + '><small>' + X.WALL_NAMES[k] + '</small></div>').join('') + '</div>';
      case 'colors': return row('選擇您的模式', '變更 Windows 與應用程式的色彩', '<div class="s-seg">' + btn('set:theme:light', '「淺色」', '☀️ 淺色', s.theme === 'light' ? 'on' : '') + btn('set:theme:dark', '「深色」', '🌙 深色', s.theme === 'dark' ? 'on' : '') + '</div>') + row('透明效果', '', tog('set:transp', '透明效果', true));
      case 'taskbar': return row('工作列對齊方式', '開始按鈕和圖示放在中間或靠左', sel('set:align', '工作列對齊方式', s.align === 'center' ? '置中' : '靠左', ['置中', '靠左'])) + row('搜尋', '', sel('set:searchbox', '搜尋', '搜尋方塊', ['搜尋方塊', '僅搜尋圖示', '隱藏']));
      case 'apps': return card('set:go:installed', '📦', '已安裝的應用程式', '解除安裝、修復') + card('set:defaults', '⭐', '預設應用程式', '開啟檔案時使用的程式') + card('set:startup', '🚀', '啟動', '登入時自動執行的程式');
      case 'installed': return st.apps.map((a) => { const Ap = A[a]; return row(Ap.icon + ' ' + Ap.name, Ap.system ? 'Windows 內建（無法解除安裝）' : (Ap.size2 || '32.5 MB') + ' ・ ' + (Ap.pub || '練習用 App'), Ap.system ? '' : btn('set:uninstall:' + a, '「' + Ap.name + '」的解除安裝按鈕', '解除安裝')); }).join('');
      case 'accounts': return '<div class="s-hero">👤<div><b>' + esc(st.userName) + '</b><small>本機帳戶 ・ 系統管理員</small></div></div>' + card('set:go:others', '👥', '其他使用者', '新增家人或同事的帳戶') + card('set:signin', '🔑', '登入選項', 'PIN、密碼、指紋');
      case 'others': return row('新增其他使用者', '讓別人用自己的帳戶登入，桌面與檔案分開', btn('set:user:add', '「新增帳戶」按鈕', '新增帳戶')) + st.users.filter((u) => !u.me).map((u) => row('👤 ' + u.name, u.type, btn('set:user:type:' + u.name, '「' + u.name + '」的變更帳戶類型', '變更帳戶類型') + ' ' + btn('set:user:del:' + u.name, '「' + u.name + '」的移除', '移除'))).join('');
      case 'time': return card('set:go:datetime', '🕒', '日期和時間', '時區、自動設定時間') + card('set:lang', '🌐', '語言與地區', '中文（台灣）') + card('set:typing', '⌨️', '輸入', '注音、倉頡、新注音');
      case 'datetime': return row('目前日期與時間', new Date().toLocaleString('zh-TW'), '') + row('自動設定時間', '', tog('set:autoTime', '自動設定時間', s.autoTime)) + row('時區', '', sel('set:tz', '時區', s.tz, ['(UTC+08:00) 台北', '(UTC+09:00) 東京', '(UTC+00:00) 倫敦', '(UTC-08:00) 太平洋時間']));
      case 'access': return row('文字大小', '讓所有文字變大，比較好閱讀', '<input type="range" min="100" max="225" step="25" value="' + (s.textSize || 100) + '"' + attr('set:textSize', '文字大小滑桿') + '><b>' + (s.textSize || 100) + '%</b>') + row('放大鏡', '⊞＋加號 開啟', tog('set:magnifier', '放大鏡', s.magnifier)) + row('對比佈景主題', '', tog('set:contrast', '對比佈景主題', s.contrast)) + row('朗讀程式', 'Ctrl＋⊞＋Enter', tog('set:narrator', '朗讀程式', s.narrator));
      case 'privacy': return card('set:open:security', '🛡️', 'Windows 安全性', '防毒、防火牆與裝置保護') + card('set:location', '📍', '位置', '允許應用程式使用位置') + card('set:camera', '📷', '相機', '允許應用程式使用相機');
      case 'update': return updatePage(st);
      default: return '<p>這個設定頁在練習版沒有內容。</p>';
    }
  }
  function updatePage(st) {
    const u = st.update;
    const hero = (ic, b, s2) => '<div class="s-hero">' + ic + '<div><b>' + b + '</b><small>' + s2 + '</small></div></div>';
    if (u.state === 'pending' || u.state === 'done') return hero(u.state === 'done' ? '✅' : '🔄', '您已經是最新狀態', '上次檢查時間：' + (u.state === 'done' ? '剛剛' : '3 天前')) + row('檢查更新', '', btn('set:upd:check', '「檢查更新」按鈕', '檢查更新', 'primary')) + row('更新記錄', '', btn('set:upd:history', '更新記錄', '檢視'));
    if (u.state === 'checking') return hero('🔄', '正在檢查更新…', '請稍候');
    if (u.state === 'available') return hero('⬇️', '有可用的更新', '2026-12 累積更新（KB50712）、Microsoft Defender 定義更新') + row('2026-12 Windows 11 累積更新', '', btn('set:upd:install', '「下載並安裝」按鈕', '下載並安裝全部', 'primary'));
    if (u.state === 'downloading') return hero('⬇️', '正在下載與安裝… ' + (u.pct || 0) + '%', '可以繼續使用電腦') + '<div class="bar big"><i style="width:' + (u.pct || 0) + '%"></i></div>';
    if (u.state === 'ready') return hero('🔁', '需要重新啟動', '重新啟動電腦以完成安裝更新。請先儲存工作。') + row('立即重新啟動', '', btn('set:upd:restart', '「立即重新啟動」按鈕', '立即重新啟動', 'primary')) + row('排程重新啟動', '', btn('set:upd:later', '排程重新啟動', '今晚 23:00'));
    return '';
  }
  function settingsAct(w, a, t, info, sim) {
    const st = sim.st, s = st.set, d = w.d;
    let m;
    const emitSet = (k) => sim.emit({ a: 'setting', t: 'setting:' + k, key: k, value: s[k] });
    if ((m = /^set:nav:(\w+)$/.exec(t))) { d.page = m[1]; return; }
    if ((m = /^set:go:(\w+)$/.exec(t))) { d.page = m[1]; return; }
    if (t === 'set:find') { if (a === 'input') { const q = info.value.trim(); const hit = Object.entries(SUBNAME).find(([k, v]) => q && v.includes(q)); if (hit) { d.page = hit[0]; sim.render(); } return true; } return true; }
    // 開關
    const togs = { 'set:night': 'night', 'set:mute': 'mute', 'set:saver': 'saver', 'set:sense': 'sense', 'set:bt': 'bt', 'set:wifi': 'wifi', 'set:airplane': 'airplane', 'set:autoTime': 'autoTime', 'set:magnifier': 'magnifier', 'set:contrast': 'contrast', 'set:narrator': 'narrator', 'set:transp': 'transp' };
    if (togs[t]) {
      if (a !== 'click') return true;
      const k = togs[t];
      s[k] = !s[k];
      if (k === 'airplane' && s.airplane) { s.wifi = false; s.bt = false; }
      if (k === 'wifi' && s.wifi) s.airplane = false;
      emitSet(k); return;
    }
    const sliders = { 'set:brightness': 'brightness', 'set:volume': 'volume', 'set:speed': 'speed', 'set:textSize': 'textSize' };
    if (sliders[t]) { if (a === 'set' || a === 'input') { s[sliders[t]] = Number(info.value); if (a === 'set') { emitSet(sliders[t]); return; } return true; } return true; }
    const sels = { 'set:scale': ['scale', (v) => parseInt(v, 10)], 'set:res': ['res'], 'set:orient': ['orient'], 'set:screenOff': ['screenOff'], 'set:sleepAfter': ['sleepAfter'], 'set:primary': ['primary', (v) => (v === '右' ? 'right' : 'left')], 'set:wheel': ['wheel', Number], 'set:align': ['align', (v) => (v === '靠左' ? 'left' : 'center')], 'set:tz': ['tz'], 'set:out': ['out'], 'set:searchbox': ['searchbox'] };
    if (sels[t]) {
      if (a !== 'set') return true;
      const [k, fn] = sels[t];
      s[k] = fn ? fn(info.value) : info.value;
      if (k === 'res' && info.value !== '1920 × 1080') sim.toast('保留這些顯示設定？', '解析度不是建議值時，畫面可能變模糊。', '🖥️');
      emitSet(k); return;
    }
    if ((m = /^set:wall:(\w+)$/.exec(t))) { s.wallpaper = m[1]; emitSet('wallpaper'); return; }
    if ((m = /^set:theme:(\w+)$/.exec(t))) { s.theme = m[1]; emitSet('theme'); return; }
    if (t === 'set:detect') { sim.toast('沒有偵測到其他顯示器', '請確認 HDMI 線已接好；也可以按 ⊞＋P 選擇投影方式。', '🖥️'); return; }
    if (t === 'set:cleanup') { if (s.cleaned) return; s.cleanPct = 0; st.ui.dlg = { app: 'settings', kind: 'cleanup', title: '移除暫存檔案', w: 460 }; return; }
    if (t === 'set:open:security') { X.closePopups(st); sim.openApp('security'); return; }
    if (t === 'set:bt:add') { st.ui.dlg = { app: 'settings', kind: 'btadd', title: '新增裝置', w: 480, step: 'type' }; return; }
    if ((m = /^set:bt:remove:(.+)$/.exec(t))) { s.btDevices = s.btDevices.filter((x) => x !== m[1]); sim.emit({ a: 'bt', t: 'bt:remove', l: '移除藍牙裝置', name: m[1] }); return; }
    if ((m = /^set:uninstall:(\w+)$/.exec(t))) { st.ui.dlg = { kind: 'confirm', title: '解除安裝', msg: '這個應用程式和其相關資訊將會解除安裝。', yes: '解除安裝', no: '取消', then: 'uninstall:' + m[1] }; return; }
    if (t === 'set:user:add') { st.ui.dlg = { app: 'settings', kind: 'useradd', title: '為此電腦建立使用者', w: 480, name: '', pw: '' }; return; }
    if ((m = /^set:user:type:(.+)$/.exec(t))) { const u = st.users.find((x) => x.name === m[1]); st.ui.dlg = { app: 'settings', kind: 'usertype', title: '變更帳戶類型', w: 420, name: m[1], type: u ? u.type : '標準使用者' }; return; }
    if ((m = /^set:user:del:(.+)$/.exec(t))) { st.ui.dlg = { app: 'settings', kind: 'userdel', title: '刪除帳戶及資料？', w: 440, name: m[1] }; return; }
    if (t === 'set:upd:check') { st.update.state = 'checking'; sim.later(() => { st.update.state = 'available'; sim.render(); sim.emit({ a: 'update', t: 'update:available', l: '找到更新' }); }, 1600); return; }
    if (t === 'set:upd:install') {
      st.update.state = 'downloading'; st.update.pct = 0;
      const step = () => { if (sim.dead || st.update.state !== 'downloading') return; st.update.pct = Math.min(100, st.update.pct + 20); if (st.update.pct >= 100) { st.update.state = 'ready'; sim.emit({ a: 'update', t: 'update:ready', l: '更新已下載，需要重新啟動' }); } sim.render(); if (st.update.state === 'downloading') sim.later(step, 500); };
      sim.later(step, 400); return;
    }
    if (t === 'set:upd:restart') {
      st.wins = []; X.closePopups(st);
      st.scene = 'updating'; st.updPct = 0;
      const step = () => { if (sim.dead) return; st.updPct = Math.min(100, st.updPct + 25); sim.render(); if (st.updPct < 100) sim.later(step, 450); else sim.later(() => { st.scene = 'restarting'; sim.render(); sim.later(() => { st.update.state = 'done'; st.scene = 'lock'; sim.render(); sim.emit({ a: 'update', t: 'update:done', l: '更新完成並重新啟動' }); }, 1500); }, 400); };
      sim.later(step, 400); return;
    }
    if (t === 'set:upd:later') { sim.toast('已排程重新啟動', '今晚 23:00 會自動重新啟動完成更新。', '🕚'); return; }
    if (/^set:/.test(t) && a === 'click') { if (/^set:(lang|typing|printers|defaults|startup|signin|lockscreen|location|camera|upd:history|ip)$/.test(t.slice(0))) sim.toast('練習版', '這個項目在練習版只做介紹。', 'ℹ️'); return; }
    return true;
  }
  X.dialogs.cleanup = function () { return '<p>正在掃描可以移除的檔案…</p><table class="ck"><tr><td>☑ 暫存檔案</td><td>12.1 GB</td></tr><tr><td>☑ Windows Update 清理</td><td>21.4 GB</td></tr><tr><td>☑ 縮圖</td><td>0.8 GB</td></tr><tr><td>☑ 資源回收筒</td><td>14.0 GB</td></tr></table><div class="dlg-acts">' + btn('cl:ok', '「移除檔案」按鈕', '移除檔案', 'primary') + btn('dlg:close', '取消', '取消') + '</div>'; };
  X.dialogs.btadd = function (d, sim) {
    if (!sim.st.set.bt) return '<p>藍牙目前是「關閉」的，請先在「藍牙與裝置」把藍牙開啟。</p><div class="dlg-acts">' + btn('dlg:close', '確定', '確定', 'primary') + '</div>';
    if (d.step === 'type') return '<p>新增裝置：選擇要新增的裝置類型</p>' + card('bt:type:bt', '🔷', '藍牙', '滑鼠、鍵盤、手寫筆、耳機、手機') + card('bt:type:wd', '📺', '無線顯示器或擴充座', '') + card('bt:type:other', '🔌', '其他裝置', 'DLNA、Xbox 控制器');
    if (d.step === 'scan') return '<p>請確認裝置已開啟配對模式（通常要長按裝置上的藍牙鍵）。</p>' + ['藍牙滑鼠 M350', '藍牙耳機 Buds', '手機 Galaxy'].map((n) => card('bt:dev:' + n, n.includes('滑鼠') ? '🖱️' : n.includes('耳機') ? '🎧' : '📱', n, '可配對')).join('');
    return '<p>✅ 您的裝置「' + esc(d.dev) + '」已經可以使用了！</p><div class="dlg-acts">' + btn('dlg:close', '完成', '完成', 'primary') + '</div>';
  };
  X.dialogs.useradd = function (d) {
    return '<p>誰將使用這部電腦？</p><div class="sv-row">使用者名稱：<input class="wide"' + attr('ua:name', '使用者名稱輸入框') + ' value="' + esc(d.name) + '"></div><div class="sv-row">密碼：<input type="password" class="wide"' + attr('ua:pw', '密碼輸入框') + ' value="' + esc(d.pw) + '"></div><p class="muted small">密碼至少 4 個字；忘記密碼時要回答安全性問題。</p><div class="dlg-acts">' + btn('ua:ok', '「下一步」按鈕', '下一步', 'primary') + btn('dlg:close', '取消', '取消') + '</div>';
  };
  X.dialogs.usertype = function (d) {
    return '<p>「' + esc(d.name) + '」的帳戶類型：</p>' + sel('ut:type', '帳戶類型', d.type, ['標準使用者', '系統管理員']) + '<p class="muted small">系統管理員可以安裝軟體、變更所有設定；一般家人與小孩建議用「標準使用者」。</p><div class="dlg-acts">' + btn('ut:ok', '確定', '確定', 'primary') + btn('dlg:close', '取消', '取消') + '</div>';
  };
  X.dialogs.userdel = function (d) { return '<p>刪除「' + esc(d.name) + '」的帳戶會移除他的桌面、文件與所有資料。</p><div class="dlg-acts">' + btn('ud:ok', '刪除帳戶及資料', '刪除帳戶及資料', 'primary') + btn('dlg:close', '取消', '取消') + '</div>'; };
  function settingsDlg(d, a, t, info, sim) {
    const st = sim.st;
    let m;
    if (t === 'cl:ok') { st.set.cleaned = true; st.ui.dlg = null; sim.emit({ a: 'setting', t: 'setting:cleaned', key: 'cleaned', value: true }); sim.toast('已移除暫存檔案', '釋放了 48.3 GB 的空間。', '🧹'); return true; }
    if (t === 'bt:type:bt') { d.step = 'scan'; return true; }
    if (/^bt:type:/.test(t)) { sim.toast('找不到裝置', '這次練習請選「藍牙」。', 'ℹ️'); return true; }
    if ((m = /^bt:dev:(.+)$/.exec(t))) { d.step = 'done'; d.dev = m[1]; if (!st.set.btDevices.includes(m[1])) st.set.btDevices.push(m[1]); sim.emit({ a: 'bt', t: 'bt:pair', l: '配對藍牙裝置', name: m[1] }); return true; }
    if (t === 'ua:name') { if (a === 'input') d.name = info.value; return true; }
    if (t === 'ua:pw') { if (a === 'input') d.pw = info.value; return true; }
    if (t === 'ua:ok') {
      const n = String(d.name || '').trim();
      if (!n) { sim.toast('請輸入使用者名稱', '', '⚠️'); return true; }
      if (String(d.pw || '').length < 4) { sim.toast('密碼太短', '密碼至少 4 個字。', '⚠️'); return true; }
      if (st.users.some((u) => u.name === n)) { sim.toast('名稱已經有人用了', n, '⚠️'); return true; }
      st.users.push({ name: n, type: '標準使用者' }); st.ui.dlg = null;
      sim.emit({ a: 'user', op: 'add', t: 'user:add', l: '新增使用者', name: n });
      return true;
    }
    if (t === 'ut:type') { if (a === 'set') d.type = info.value; return true; }
    if (t === 'ut:ok') { const u = st.users.find((x) => x.name === d.name); if (u) u.type = d.type; st.ui.dlg = null; sim.emit({ a: 'user', op: 'type', t: 'user:type', l: '變更帳戶類型', name: d.name, value: d.type }); return true; }
    if (t === 'ud:ok') { st.users = st.users.filter((x) => x.name !== d.name); st.ui.dlg = null; sim.emit({ a: 'user', op: 'del', t: 'user:del', l: '刪除使用者', name: d.name }); return true; }
    return false;
  }

  // ================================================================ Windows 安全性
  A.security = {
    name: 'Windows 安全性', icon: '🛡️', size: [880, 560], single: true, system: true, kw: '防毒 掃毒 defender 病毒 防火牆',
    init(w, data) { w.d = { page: data.page || 'home', opt: 'quick' }; },
    reopen(w, data) { if (data.page) w.d.page = data.page; },
    owns: (t) => /^sec:/.test(t),
    render(w, sim) {
      const st = sim.st, d = w.d, sc = st.scan;
      const nav = [['home', '🏠', '首頁'], ['virus', '🦠', '病毒與威脅防護'], ['firewall', '🔥', '防火牆與網路保護'], ['browser', '🌐', '應用程式與瀏覽器控制'], ['device', '💻', '裝置安全性']];
      let h = '<div class="s-wrap"><div class="s-nav">' + nav.map(([p, ic, n]) => '<div class="nv' + (d.page === p ? ' on' : '') + '"' + attr('sec:nav:' + p, '左邊的「' + n + '」') + '>' + ic + ' ' + n + '</div>').join('') + '</div><div class="s-page">';
      const threats = Object.keys(st.fs).filter((p) => st.fs[p].threat);
      if (d.page === 'home') {
        h += '<h2>安全性概覽</h2><div class="sec-tiles">' +
          tile('sec:nav:virus', '🦠', '病毒與威脅防護', sc.state === 'threat' ? '⚠ 發現威脅，需要處理' : '不需要採取任何動作', sc.state === 'threat') +
          tile('sec:nav:firewall', '🔥', '防火牆與網路保護', st.firewall ? '不需要採取任何動作' : '⚠ 防火牆已關閉，您的裝置可能容易受到攻擊', !st.firewall) +
          tile('sec:nav:browser', '🌐', '應用程式與瀏覽器控制', '不需要採取任何動作') + tile('sec:nav:device', '💻', '裝置安全性', 'TPM 2.0 安全性處理器已啟用') + '</div>';
      } else if (d.page === 'virus') {
        h += '<h2>🦠 病毒與威脅防護</h2>';
        if (sc.state === 'running') h += '<div class="s-hero">🔎<div><b>' + (sc.kind === 'full' ? '完整掃描' : sc.kind === 'item' ? '掃描「' + esc(B(sc.item || '')) + '」' : '快速掃描') + '執行中… ' + sc.pct + '%</b><small>已掃描 ' + Math.round(sc.pct * 523) + ' 個檔案</small></div></div><div class="bar big"><i style="width:' + sc.pct + '%"></i></div>' + btn('sec:cancel', '取消掃描', '取消');
        else if (sc.state === 'threat') {
          h += '<div class="s-hero warn">⚠️<div><b>發現威脅</b><small>請立即處理。開始建議的動作。</small></div></div>';
          for (const p of threats) h += row('🦠 ' + B(p), '嚴重性：嚴重 ・ ' + (st.fs[p].threatName || 'Trojan:Win32/練習用測試病毒') + ' ・ 位置：' + P(p), '');
          h += '<div class="dlg-acts left">' + btn('sec:remove', '「啟動動作」按鈕（移除威脅）', '啟動動作', 'primary') + '</div>';
        } else {
          h += '<div class="s-hero">' + (sc.state === 'clean' ? '✅' : '🛡️') + '<div><b>目前的威脅</b><small>' + (sc.last ? '沒有目前的威脅。上次掃描：' + esc(sc.last) + '（' + (sc.kind === 'full' ? '完整掃描' : '快速掃描') + '）' : '尚未掃描。建議定期執行快速掃描。') + '</small></div></div>';
          h += '<div class="dlg-acts left">' + btn('sec:quick', '「快速掃描」按鈕', '快速掃描', 'primary') + btn('sec:options', '「掃描選項」', '掃描選項') + '</div>';
          if (d.opts) h += '<div class="sec-opts">' + [['quick', '快速掃描', '檢查系統中最常見的威脅位置'], ['full', '完整掃描', '檢查硬碟上所有檔案（可能超過一小時）'], ['custom', '自訂掃描', '選擇要檢查的檔案與位置'], ['offline', 'Microsoft Defender 離線掃描', '針對難以移除的惡意軟體']].map(([k, n, s2]) => '<label' + attr('sec:opt:' + k, '「' + n + '」選項') + '><input type="radio" name="sco"' + (d.opt === k ? ' checked' : '') + '> <b>' + n + '</b><small>' + s2 + '</small></label>').join('') + btn('sec:scan-now', '「立即掃描」按鈕', '立即掃描', 'primary') + '</div>';
        }
        h += '<h3>病毒與威脅防護更新</h3>' + row('安全性情報', '上次更新：' + (st.defsUpdated ? '剛剛' : '昨天 08:12'), btn('sec:defs', '「保護更新」按鈕', '保護更新'));
        h += row('即時保護', '找出並阻止惡意程式安裝或在裝置上執行', tog('sec:rt', '即時保護', st.realtime !== false));
      } else if (d.page === 'firewall') {
        h += '<h2>🔥 防火牆與網路保護</h2><p class="muted">防火牆會擋下網路上未經允許的連線，像大門的警衛。</p>';
        for (const [n, sub] of [['網域網路', '公司網域'], ['私人網路', '家裡、公司（信任的網路）'], ['公用網路', '咖啡店、車站等公共 Wi-Fi']]) h += row((st.firewall ? '✅ ' : '⚠️ ') + n + '（' + sub + '）', st.firewall ? '防火牆已開啟' : '防火牆已關閉', '');
        h += '<div class="dlg-acts left">' + (st.firewall ? btn('sec:fw', '「關閉防火牆」', '關閉防火牆') : btn('sec:fw', '「開啟」防火牆按鈕', '開啟', 'primary')) + btn('sec:fwallow', '允許應用程式通過防火牆', '允許應用程式通過防火牆') + '</div>';
      } else {
        h += '<h2>' + (d.page === 'browser' ? '🌐 應用程式與瀏覽器控制' : '💻 裝置安全性') + '</h2><p>' + (d.page === 'browser' ? 'SmartScreen 會檢查從網路下載的檔案和程式，擋下可疑的程式。' : '安全性處理器（TPM 2.0）與安全開機已啟用，Windows 11 需要它們才能安裝。') + '</p>';
      }
      return h + '</div></div>';
    },
    act(w, a, t, info, sim) {
      const st = sim.st, d = w.d;
      let m;
      if ((m = /^sec:nav:(\w+)$/.exec(t))) { d.page = m[1]; return; }
      if (t === 'sec:quick') { startScan(sim, 'quick'); return; }
      if (t === 'sec:options') { d.opts = !d.opts; return; }
      if ((m = /^sec:opt:(\w+)$/.exec(t))) { d.opt = m[1]; return; }
      if (t === 'sec:scan-now') { d.opts = false; startScan(sim, d.opt === 'full' ? 'full' : d.opt === 'custom' ? 'custom' : 'quick'); return; }
      if (t === 'sec:cancel') { st.scan.state = 'idle'; return; }
      if (t === 'sec:remove') {
        for (const p of Object.keys(st.fs).filter((q) => st.fs[q].threat)) F.removeNode(sim, p);
        st.scan.state = 'clean'; st.scan.found = [];
        sim.emit({ a: 'scan', t: 'scan:removed', l: '移除威脅' });
        sim.toast('威脅已移除', '您的裝置現在受到保護。', '🛡️');
        return;
      }
      if (t === 'sec:defs') { st.defsUpdated = true; sim.toast('保護更新', '安全性情報已是最新版本。', '🛡️'); sim.emit({ a: 'scan', t: 'scan:defs', l: '更新病毒定義' }); return; }
      if (t === 'sec:rt') { if (a !== 'click') return true; st.realtime = st.realtime === false; sim.emit({ a: 'setting', t: 'setting:realtime', key: 'realtime', value: st.realtime }); return; }
      if (t === 'sec:fw') { st.firewall = !st.firewall; sim.emit({ a: 'setting', t: 'setting:firewall', key: 'firewall', value: st.firewall }); if (!st.firewall) sim.toast('防火牆已關閉', '建議保持開啟，以保護電腦不受網路攻擊。', '⚠️'); return; }
      if (t === 'sec:fwallow') { sim.toast('允許的應用程式', '練習版只做介紹：這裡可以勾選允許哪些程式通過防火牆。', 'ℹ️'); return; }
      return false;
    },
  };
  function tile(t, ic, n, sub, warn) { return '<div class="sec-tile' + (warn ? ' warn' : '') + '"' + attr(t, '「' + n + '」') + '><span>' + ic + '</span><b>' + esc(n) + '</b><small>' + esc(sub) + '</small></div>'; }
  function startScan(sim, kind, item) {
    const st = sim.st;
    st.scan = { state: 'running', kind, pct: 0, last: st.scan.last, found: [], item };
    const w = sim.win('security');
    if (w) w.d.page = 'virus';
    const step = () => {
      if (sim.dead || st.scan.state !== 'running') return;
      st.scan.pct = Math.min(100, st.scan.pct + (kind === 'full' ? 10 : 20));
      if (st.scan.pct >= 100) {
        const area = item ? Object.keys(st.fs).filter((p) => p === item || p.startsWith(item + '/')) : Object.keys(st.fs);
        const found = area.filter((p) => st.fs[p].threat);
        st.scan.state = found.length ? 'threat' : 'clean';
        st.scan.found = found;
        const d = new Date(); st.scan.last = d.getMonth() + 1 + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        sim.emit({ a: 'scan', t: 'scan:done', l: '掃描完成', kind, found: found.length });
        if (found.length) sim.toast('發現威脅', 'Microsoft Defender 找到 ' + found.length + ' 個威脅，請開啟 Windows 安全性處理。', '⚠️');
      }
      sim.render();
      if (st.scan.state === 'running') sim.later(step, 450);
    };
    sim.later(step, 400);
  }
  X.scanItem = function (sim, p) { sim.openApp('security', { page: 'virus' }); startScan(sim, 'item', p); };

  // ================================================================ 瀏覽器（Microsoft Edge 練習版）
  const SITES = {
    home: { title: '新索引標籤' },
    search: { title: '搜尋結果' },
    'xiaoke.tw/learn': { title: '小柯電腦教室', body: '<h1>🎓 小柯電腦教室</h1><p>歡迎來到練習用網站！這裡的內容都是虛擬的。</p><ul><li>Windows 11 入門：開始功能表、檔案總管</li><li>上網安全：不明連結不要點</li></ul>' },
    'xiaoke.tw/download': { title: '範例下載中心', body: '<h1>⬇️ 範例下載中心</h1><p>點「下載」把檔案存到「下載」資料夾（練習用，安全）。</p>', dl: ['範例文件.pdf', '練習照片.zip', '桌布_海洋.jpg'] },
    'weather.xiaoke.tw': { title: '天氣', body: '<h1>⛅ 台中市 今天 24°C</h1><p>多雲時晴，降雨機率 20%。明天 26°C。</p>' },
    'free-gift.example': { title: '恭喜中獎！！', body: '<h1 style="color:#d22">🎁 恭喜您成為第 1,000,000 位訪客！</h1><p>立即下載「領獎程式」並輸入信用卡號就能領 iPhone！</p><p class="muted">（這是練習辨識詐騙的假網站：要求下載不明程式、索取個資的都是詐騙！）</p>', dl: ['領獎程式.exe'] },
  };
  A.edge = {
    name: 'Microsoft Edge', icon: '🌐', size: [960, 580], kw: '瀏覽器 上網 網頁 edge',
    init(w, data) { w.d = { url: '', page: 'home', q: '', hist: [], favs: [], dlOpen: false }; if (data.url) go2(w, data.url); },
    title(w) { return (SITES[w.d.page] || {}).title || w.d.page; },
    owns: (t) => /^edge:/.test(t),
    render(w, sim) {
      const d = w.d;
      let h = '<div class="ed-bar">' + btn('edge:back', '上一頁（←）', '←', 'ic nofocus') + btn('edge:reload', '重新整理（⟳）', '⟳', 'ic nofocus') + btn('edge:home', '首頁（⌂）', '⌂', 'ic nofocus') +
        '<input class="ed-addr" placeholder="搜尋或輸入網址"' + attr('edge:addr', '網址列') + ' value="' + esc(d.addr != null ? d.addr : d.url) + '">' + btn('edge:fav', '加入我的最愛（☆）', d.favs.includes(d.page) ? '★' : '☆', 'ic nofocus') + btn('edge:dl', '下載（⬇）', '⬇', 'ic nofocus') + '</div>';
      if (d.favs.length) h += '<div class="ed-favs">' + d.favs.map((f) => '<span' + attr('edge:go:' + f, '我的最愛「' + ((SITES[f] || {}).title || f) + '」') + '>★ ' + esc((SITES[f] || {}).title || f) + '</span>').join('') + '</div>';
      h += '<div class="ed-page">';
      if (d.page === 'home') {
        h += '<div class="ed-home"><h1>🔎</h1><div class="ed-sbox"><input placeholder="搜尋網路"' + attr('edge:q', '首頁的搜尋方塊') + ' value="' + esc(d.q) + '">' + btn('edge:search', '搜尋按鈕', '搜尋', 'primary') + '</div><div class="ed-links">' +
          [['xiaoke.tw/learn', '🎓', '小柯電腦教室'], ['xiaoke.tw/download', '⬇️', '範例下載中心'], ['weather.xiaoke.tw', '⛅', '天氣']].map(([u, ic, n]) => '<div' + attr('edge:go:' + u, '「' + n + '」捷徑') + '><span>' + ic + '</span>' + n + '</div>').join('') + '</div></div>';
      } else if (d.page === 'search') {
        h += '<div class="ed-res"><p class="muted">「' + esc(d.q) + '」的搜尋結果（練習用）</p>' + [['xiaoke.tw/learn', '小柯電腦教室｜' + d.q + ' 的教學'], ['xiaoke.tw/download', '範例下載中心｜免費練習檔案'], ['weather.xiaoke.tw', '天氣｜今天天氣'], ['free-gift.example', '⚠ 免費送 iPhone！點我領獎']].map(([u, n]) => '<div class="r"' + attr('edge:go:' + u, '搜尋結果「' + n + '」') + '><b>' + esc(n) + '</b><small>https://' + u + '</small></div>').join('') + '</div>';
      } else {
        const S = SITES[d.page];
        h += '<div class="ed-site">' + (S ? S.body : '<h1>找不到這個網頁</h1><p>練習版只有幾個虛擬網站：xiaoke.tw/learn、xiaoke.tw/download、weather.xiaoke.tw。</p>');
        if (S && S.dl) h += S.dl.map((f) => '<div class="s-row"><div><b>' + X.TYPE[X.extOf(f)][0] + ' ' + esc(f) + '</b></div>' + btn('edge:get:' + f, '「' + f + '」的下載按鈕', '下載', f.endsWith('.exe') ? 'danger' : 'primary') + '</div>').join('');
        h += '</div>';
      }
      h += '</div>';
      if (d.dlOpen) h += '<div class="ed-dlpanel"><b>下載</b>' + (sim.st.edge.downloads.length ? sim.st.edge.downloads.map((f) => '<div class="row"' + attr('edge:open:' + f, '下載的「' + f + '」') + '>' + X.TYPE[X.extOf(f)][0] + ' ' + esc(f) + '<small>開啟檔案</small></div>').join('') : '<p class="muted">沒有下載</p>') + '<div class="row"' + attr('edge:dlfolder', '開啟下載資料夾') + '>📁 開啟下載資料夾</div></div>';
      return h;
    },
    act(w, a, t, info, sim) {
      const d = w.d, st = sim.st;
      let m;
      if (t === 'edge:addr') { if (a === 'input') { d.addr = info.value; return true; } return true; }
      if (t === 'edge:q') { if (a === 'input') { d.q = info.value; return true; } return true; }
      if (t === 'edge:search') { if (!String(d.q).trim()) return; go2(w, 'search?' + d.q); sim.emit({ a: 'web', t: 'web:search', l: '搜尋', q: d.q }); return; }
      if ((m = /^edge:go:(.+)$/.exec(t))) { go2(w, m[1]); sim.emit({ a: 'web', t: 'web:' + m[1], l: (SITES[m[1]] || {}).title || m[1] }); return; }
      if (t === 'edge:home') { go2(w, 'home'); return; }
      if (t === 'edge:back') { if (d.hist.length) { const p = d.hist.pop(); d.page = p; d.url = p === 'home' ? '' : p; d.addr = null; } return; }
      if (t === 'edge:reload') return;
      if (t === 'edge:fav') { if (d.page !== 'home' && d.page !== 'search' && !d.favs.includes(d.page)) { d.favs.push(d.page); sim.emit({ a: 'web', t: 'web:fav', l: '加入我的最愛' }); } return; }
      if (t === 'edge:dl') { d.dlOpen = !d.dlOpen; return; }
      if ((m = /^edge:get:(.+)$/.exec(t))) {
        const f = m[1];
        const p = '下載/' + F.uniqueName(sim, '下載', f);
        F.writeFile(sim, p, f.endsWith('.jpg') ? 'ocean' : '', f.endsWith('.zip') ? { zip: ['海邊.jpg', '山景.jpg'] } : f.endsWith('.exe') ? { threat: true, threatName: 'Trojan:Win32/假領獎程式' } : {});
        if (!st.edge.downloads.includes(B(p))) st.edge.downloads.push(B(p));
        d.dlOpen = true;
        sim.emit({ a: 'fs', op: 'download', path: p, t: 'fs:' + p, l: B(p) });
        if (f.endsWith('.exe')) sim.toast('⚠ 這個檔案可能有害', '「' + f + '」不常被下載，可能會傷害您的裝置。', '⚠️');
        return;
      }
      if ((m = /^edge:open:(.+)$/.exec(t))) { X.openFile(sim, '下載/' + m[1]); return; }
      if (t === 'edge:dlfolder') { d.dlOpen = false; sim.openApp('explorer', { path: '下載' }); return; }
      return false;
    },
    key(w, k, sim) {
      if (k !== 'enter') return false;
      const ae = document.activeElement;
      if (ae && ae.dataset.t === 'edge:q') { this.act(w, 'click', 'edge:search', {}, sim); return true; }
      if (ae && ae.dataset.t === 'edge:addr') {
        const v = String(w.d.addr || '').trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
        if (!v) return true;
        if (SITES[v] || /\.(tw|com|example)/.test(v)) { go2(w, v); sim.emit({ a: 'web', t: 'web:' + v, l: v }); } else { w.d.q = v; go2(w, 'search?' + v); sim.emit({ a: 'web', t: 'web:search', l: '搜尋', q: v }); }
        return true;
      }
      return false;
    },
  };
  function go2(w, u) {
    const d = w.d;
    d.hist.push(d.page);
    if (/^search\?/.test(u)) { d.page = 'search'; d.q = u.slice(7); d.url = 'https://www.bing.com/search?q=' + d.q; }
    else { d.page = u; d.url = u === 'home' ? '' : 'https://' + u; }
    d.addr = null;
  }

  // ================================================================ 剪取工具
  A.snip = {
    name: '剪取工具', icon: '✂️', size: [560, 380], single: true, kw: '截圖 螢幕擷取 snip',
    init(w) { w.d = { last: null }; },
    owns: (t) => /^snip:/.test(t),
    render(w) {
      return '<div class="snip-app"><div class="dlg-acts left">' + btn('snip:new', '「＋ 新增」按鈕', '＋ 新增', 'primary') + '<span class="muted">模式：矩形 ・ 延遲：無</span></div>' +
        (w.d.last ? '<div class="snip-prev">🖼️<b>' + esc(B(w.d.last)) + '</b><small>已自動存到「圖片 › 螢幕擷取畫面」，也複製到剪貼簿了。</small></div>' : '<p class="muted">按「＋ 新增」或 ⊞＋Shift＋S，再用滑鼠拖曳出要擷取的範圍。</p>') + '</div>';
    },
    act(w, a, t, info, sim) {
      if (t === 'snip:new') { w.prev = w.state; w.state = 'min'; sim.st.ui.snip = { r: null, from: w.id }; return; }
      return false;
    },
  };
  // 拖曳完成擷取範圍（核心的 snip:area）
  const actCore = X._act;
  X.finishSnip = function (sim) {
    const st = sim.st;
    if (!st.ui.snip) return;
    const r = st.ui.snip.r;
    if (!r || r[2] < 20 || r[3] < 20) { st.ui.snip.r = null; sim.toast('範圍太小', '請按住左鍵拖曳出一個比較大的方框。', 'ℹ️'); return; }
    st.snipCount = (st.snipCount || 0) + 1;
    F.mkdir(sim, '圖片/螢幕擷取畫面');
    const p = '圖片/螢幕擷取畫面/' + F.uniqueName(sim, '圖片/螢幕擷取畫面', '螢幕擷取畫面 ' + st.snipCount + '.png');
    F.writeFile(sim, p, 'family');
    st.ui.snip = null;
    st.clip = st.clip && st.clip.op ? st.clip : st.clip;
    const w = sim.win('snip');
    if (w) { w.d.last = p; w.state = w.prev || 'normal'; }
    sim.emit({ a: 'fs', op: 'snip', path: p, t: 'fs:' + p, l: B(p) });
    sim.toast('已將剪取內容複製到剪貼簿', '也存到「圖片 › 螢幕擷取畫面」了。', '✂️');
  };

  // ================================================================ 工作管理員
  A.taskmgr = {
    name: '工作管理員', icon: '📊', size: [720, 480], single: true, system: true, kw: '工作管理 結束 當機 沒有回應',
    init(w) { w.d = { tab: 'proc', sel: null }; },
    owns: (t) => /^tm:/.test(t),
    render(w, sim) {
      const st = sim.st, d = w.d;
      let h = '<div class="tm-tabs">' + btn('tm:tab:proc', '「處理程序」分頁', '處理程序', d.tab === 'proc' ? 'on' : '') + btn('tm:tab:perf', '「效能」分頁', '效能', d.tab === 'perf' ? 'on' : '') + btn('tm:tab:start', '「啟動應用程式」分頁', '啟動應用程式', d.tab === 'start' ? 'on' : '') + '</div>';
      if (d.tab === 'perf') return h + '<div class="tm-perf">' + [['CPU', st.hung ? 97 : 12], ['記憶體', st.hung ? 88 : 46], ['磁碟 0 (C:)', 3], ['Wi-Fi', st.set.wifi ? 2 : 0]].map(([n, v]) => '<div class="s-row"><div><b>' + n + '</b><small>' + v + '%</small></div><div class="bar"><i style="width:' + v + '%;background:' + (v > 80 ? '#d33' : '#3a7bd5') + '"></i></div></div>').join('') + '</div>';
      if (d.tab === 'start') return h + '<div class="ex-rows"><div class="row head"><span>名稱</span><small>狀態</small><small>啟動影響</small></div><div class="row">☁️ 雲端同步小幫手<small>已啟用</small><small>高</small></div><div class="row">💬 聊天程式<small>已啟用</small><small>中</small></div></div><p class="muted small">開機很慢時，可以停用不需要一開機就執行的程式。</p>';
      const procs = st.wins.map((x) => [x.app, A[x.app].icon + ' ' + A[x.app].name, '執行中', '2.1%', '86 MB']);
      if (st.hung) procs.unshift(['hung', '🎞️ 影像轉檔小幫手', '沒有回應', '95.4%', '1,920 MB']);
      procs.push(['bg1', '🛡️ Microsoft Defender 服務', '背景', '0.3%', '120 MB'], ['bg2', '📁 Windows 檔案總管', '背景', '0.5%', '64 MB']);
      h += '<div class="ex-rows tm"><div class="row head"><span>名稱</span><small>狀態</small><small>CPU</small><small>記憶體</small></div>';
      for (const [id, n, s2, c, m2] of procs) h += '<div class="row' + (d.sel === id ? ' sel' : '') + (s2 === '沒有回應' ? ' bad' : '') + '"' + attr('tm:proc:' + id, '處理程序「' + n.replace(/^\S+\s/, '') + '」') + '>' + esc(n) + '<small>' + s2 + '</small><small>' + c + '</small><small>' + m2 + '</small></div>';
      return h + '</div><div class="dlg-acts">' + btn('tm:end', '「結束工作」按鈕', '結束工作', 'primary') + '</div>';
    },
    act(w, a, t, info, sim) {
      const st = sim.st, d = w.d;
      let m;
      if ((m = /^tm:tab:(\w+)$/.exec(t))) { d.tab = m[1]; return; }
      if ((m = /^tm:proc:(\w+)$/.exec(t))) { d.sel = m[1]; return; }
      if (t === 'tm:end') {
        if (!d.sel) { sim.toast('請先選取', '先在清單中按一下要結束的程式。', 'ℹ️'); return; }
        if (d.sel === 'hung') { st.hung = false; d.sel = null; sim.emit({ a: 'task', t: 'task:end:hung', l: '結束沒有回應的程式' }); return; }
        if (/^bg/.test(d.sel)) { sim.toast('不建議結束', '這是 Windows 的系統背景程式，結束可能讓電腦不穩定。', '⚠️'); sim.emit({ a: 'task', t: 'task:end:' + d.sel, l: '結束系統程式' }); return; }
        const ww = st.wins.find((x) => x.app === d.sel);
        if (ww) X.closeWin(sim, ww);
        d.sel = null;
        return;
      }
      return false;
    },
  };

  // ================================================================ 小算盤
  A.calc = {
    name: '小算盤', icon: '🧮', size: [330, 470], single: true, kw: '計算機 calculator',
    init(w) { w.d = { disp: '0', acc: null, op: null, fresh: true }; },
    owns: (t) => /^calc:/.test(t),
    render(w) {
      const keys = ['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '±', '0', '.', '='];
      return '<div class="calc"><div class="calc-disp"' + attr('calc:disp', '小算盤的顯示') + '>' + esc(w.d.disp) + '</div><div class="calc-keys">' + keys.map((k) => '<b class="' + (k === '=' ? 'eq' : /[÷×−+]/.test(k) ? 'op' : '') + '"' + attr('calc:' + k, '「' + k + '」鍵') + '>' + k + '</b>').join('') + '</div></div>';
    },
    act(w, a, t, info, sim) {
      const d = w.d, k = t.slice(5);
      const fn = { '+': (x, y) => x + y, '−': (x, y) => x - y, '×': (x, y) => x * y, '÷': (x, y) => (y === 0 ? NaN : x / y) };
      const num = () => parseFloat(d.disp);
      const show = (v) => { d.disp = isFinite(v) ? String(Math.round(v * 1e10) / 1e10) : '無法除以零'; };
      if (/^[0-9]$/.test(k)) { d.disp = d.fresh || d.disp === '0' ? k : d.disp + k; d.fresh = false; }
      else if (k === '.') { if (d.fresh) { d.disp = '0.'; d.fresh = false; } else if (!d.disp.includes('.')) d.disp += '.'; }
      else if (k === 'C') { d.disp = '0'; d.acc = null; d.op = null; d.fresh = true; }
      else if (k === '⌫') { d.disp = d.disp.length > 1 ? d.disp.slice(0, -1) : '0'; }
      else if (k === '±') show(-num());
      else if (k === '%') show(num() / 100);
      else if (fn[k]) { if (d.op && !d.fresh) show(fn[d.op](d.acc, num())); d.acc = num(); d.op = k; d.fresh = true; }
      else if (k === '=') { if (d.op) { show(fn[d.op](d.acc, num())); d.op = null; d.fresh = true; sim.emit({ a: 'calc', t: 'calc:result', l: '計算結果', value: d.disp }); } }
      else return false;
    },
    key(w, k, sim) {
      const map = { enter: '=', backspace: '⌫', esc: 'C', '+': '+', '-': '−', '*': '×', '/': '÷', 'shift+=': '+', 'shift+8': '×' };
      const kk = /^[0-9.]$/.test(k) ? k : map[k];
      if (!kk) return false;
      this.act(w, 'click', 'calc:' + kk, {}, sim);
      return true;
    },
  };

  // ================================================================ 相片
  A.photos = {
    name: '相片', icon: '🖼️', size: [760, 520], kw: '圖片 照片 photo',
    init(w, data) { w.d = { file: data.file || null, rot: 0 }; },
    title(w) { return w.d.file ? B(w.d.file) + ' - 相片' : '相片'; },
    owns: (t) => /^photo:/.test(t),
    render(w, sim) {
      const n = w.d.file ? sim.st.fs[w.d.file] : null;
      if (!n) return '<div class="ex-empty">沒有開啟相片。可以在檔案總管對圖片連按兩下。</div>';
      return '<div class="ph-bar">' + btn('photo:prev', '上一張（◀）', '◀', 'ic nofocus') + btn('photo:next', '下一張（▶）', '▶', 'ic nofocus') + btn('photo:rot', '旋轉（⟳）', '⟳ 旋轉', 'nofocus') + btn('photo:wall', '「設定為背景」', '🖼️ 設定為背景', 'nofocus') + btn('photo:del', '刪除（🗑）', '🗑️', 'ic nofocus') + '</div>' +
        '<div class="ph-view"><div class="ph-img" style="background:' + (X.WALL[n.text] || X.WALL.ocean) + ';transform:rotate(' + w.d.rot + 'deg)"><span>' + esc(n.name) + '</span></div></div>';
    },
    act(w, a, t, info, sim) {
      const st = sim.st, d = w.d;
      const sib = () => F.listDir(sim, P(d.file)).filter((p) => /\.(jpg|png)$/i.test(p));
      if (t === 'photo:prev' || t === 'photo:next') { const s = sib(); const i = s.indexOf(d.file); if (s.length) d.file = s[(i + (t === 'photo:next' ? 1 : s.length - 1)) % s.length]; d.rot = 0; return; }
      if (t === 'photo:rot') { d.rot = (d.rot + 90) % 360; sim.emit({ a: 'photo', t: 'photo:rot', l: '旋轉相片' }); return; }
      if (t === 'photo:wall') { const n = st.fs[d.file]; st.set.wallpaper = X.WALL[n.text] ? n.text : 'lake'; sim.emit({ a: 'setting', t: 'setting:wallpaper', key: 'wallpaper', value: st.set.wallpaper, from: d.file }); sim.toast('已設定為桌面背景', n.name, '🖼️'); return; }
      if (t === 'photo:del') { const p = d.file; const s = sib(); F.deleteNode(sim, p); const r = s.filter((x) => x !== p); d.file = r[0] || null; return; }
      return false;
    },
  };

  // ================================================================ Microsoft Store 與練習用 App
  const STORE = [['ledger', '📒', '小柯記帳本', '免費・生產力', '小柯工作室'], ['weatherx', '⛅', '天氣小幫手', '免費・天氣', '小柯工作室'], ['cards', '🗂️', '英文單字卡', '免費・教育', '小柯工作室']];
  A.store = {
    name: 'Microsoft Store', icon: '🛍️', size: [900, 560], single: true, system: true, kw: '商店 安裝 軟體 app store',
    init(w) { w.d = { q: '', busy: null, pct: 0 }; },
    owns: (t) => /^store:/.test(t),
    render(w, sim) {
      const st = sim.st, d = w.d;
      let h = '<div class="ed-bar"><input class="ed-addr" placeholder="🔍 搜尋應用程式、遊戲、電影等"' + attr('store:q', '商店的搜尋方塊') + ' value="' + esc(d.q) + '"></div><div class="store"><h2>熱門免費應用程式</h2>';
      for (const [id, ic, n, sub, pub] of STORE.filter((x) => !d.q || x[2].includes(d.q))) {
        const has = st.apps.includes(id);
        h += '<div class="s-row"><div><b>' + ic + ' ' + esc(n) + '</b><small>' + esc(sub) + ' ・ ' + esc(pub) + ' ・ ★4.6</small></div>' +
          (d.busy === id ? '<div class="bar"><i style="width:' + d.pct + '%"></i></div>' : has ? btn('store:open:' + id, '「' + n + '」的開啟按鈕', '開啟') : btn('store:get:' + id, '「' + n + '」的「取得」按鈕', '取得', 'primary')) + '</div>';
      }
      return h + '<p class="muted small">提醒：從 Microsoft Store 安裝軟體比從不明網站下載安全。</p></div>';
    },
    act(w, a, t, info, sim) {
      const st = sim.st, d = w.d;
      let m;
      if (t === 'store:q') { if (a === 'input') { d.q = info.value; sim.render(); const e = sim.find('store:q'); if (e) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); } } return true; }
      if ((m = /^store:get:(\w+)$/.exec(t))) {
        if (d.busy) return;
        d.busy = m[1]; d.pct = 0;
        const step = () => { if (sim.dead) return; d.pct += 25; if (d.pct >= 100) { st.apps.push(d.busy); sim.emit({ a: 'app', op: 'install', t: 'install:' + d.busy, l: '安裝「' + A[d.busy].name + '」', app: d.busy }); sim.toast('已安裝', A[d.busy].name + ' 已經可以在開始功能表找到。', '🛍️'); d.busy = null; } sim.render(); if (d.busy) sim.later(step, 400); };
        sim.later(step, 300); return;
      }
      if ((m = /^store:open:(\w+)$/.exec(t))) { sim.openApp(m[1]); return; }
      return false;
    },
  };
  for (const [id, ic, n, sub, pub] of STORE) {
    A[id] = { name: n, icon: ic, size: [520, 360], single: true, pub, size2: '18.2 MB', owns: () => false,
      render: () => '<div class="ex-empty">' + ic + ' ' + esc(n) + '<br><small>這是從 Microsoft Store 安裝的練習用 App（' + esc(sub) + '）。</small></div>' };
  }
  for (const k of ['explorer', 'settings', 'security', 'taskmgr', 'store', 'edge']) A[k].system = true;

  // 核心處理「擷取範圍拖曳完成」
  const prevAct = X._act;
  X._actHook = function (sim, a, t) { if (a === 'drag' && t === 'snip:area') { X.finishSnip(sim); sim.render(); return true; } return false; };
  void coreAct; void actCore; void prevAct;
})(window);
