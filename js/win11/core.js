/* 虛擬 Windows 11（教學用模擬器）核心：狀態、虛擬檔案系統、桌面、工作列、開始功能表、快速設定、右鍵選單、
 * 開機／關機／鎖定畫面、硬體（主機、筆電、滑鼠、USB 隨身碟、虛擬鍵盤）、自動示範（假游標）。
 *
 * 所有可以操作的東西都有 data-t（目標代號）與 data-l（中文名稱）。
 * 學員的每個操作都會送出事件 { a: 動作, t: 目標, l: 名稱, keys, to, value }，給「題目引擎」（task.js）判斷對錯。
 * 動作 a：click 左鍵按一下、dblclick 連按兩下、rclick 右鍵、drag 拖曳、key 鍵盤、type 打字、set 調整數值、
 *        fs 檔案操作（op）、open 開啟程式、scene 畫面切換。
 * 各應用程式（檔案總管、記事本…）在 apps.js。 */
(function (global) {
  'use strict';
  const W = 1280, H = 720, STRIP = 96;
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const attr = (t, l) => ' data-t="' + esc(t) + '"' + (l ? ' data-l="' + esc(l) + '"' : '');

  const Win11 = { W, H, STRIP, esc, attr, apps: {} };

  // ================================================================ 虛擬檔案
  const LOCS = [
    ['桌面', '🖥️'], ['下載', '⬇️'], ['文件', '📄'], ['圖片', '🖼️'], ['音樂', '🎵'], ['影片', '🎬'],
  ];
  Win11.LOCS = LOCS;
  const TYPE = {
    dir: ['📁', '檔案資料夾'], txt: ['📄', '文字文件'], docx: ['📝', '文書文件'], xlsx: ['📊', '試算表'], pdf: ['📕', 'PDF 文件'],
    jpg: ['🖼️', 'JPG 圖片'], png: ['🖼️', 'PNG 圖片'], mp3: ['🎵', 'MP3 音訊'], mp4: ['🎬', 'MP4 影片'], zip: ['🗜️', '壓縮的 (zipped) 資料夾'],
    exe: ['⚙️', '應用程式'], lnk: ['↗️', '捷徑'],
  };
  Win11.TYPE = TYPE;
  const extOf = (name) => { const m = /\.([^.]+)$/.exec(name); return m ? m[1].toLowerCase() : ''; };
  Win11.extOf = extOf;
  Win11.iconOf = (n) => (n.type === 'dir' ? '📁' : (TYPE[extOf(n.name)] || ['📄'])[0]);
  Win11.typeName = (n) => (n.type === 'dir' ? '檔案資料夾' : (TYPE[extOf(n.name)] || ['', (extOf(n.name).toUpperCase() || '') + ' 檔案'])[1]);
  const parentOf = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
  const baseOf = (p) => p.slice(p.lastIndexOf('/') + 1);
  Win11.parentOf = parentOf; Win11.baseOf = baseOf;
  const pad = (n) => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };

  /** 預設的虛擬測試範例檔案（學習與測試用） */
  Win11.SAMPLE_FILES = {
    '文件/會議紀錄.txt': '十二月份部門會議\n1. 年終盤點時間：12/20\n2. 尾牙地點：公司附近餐廳\n3. 新進同仁教育訓練',
    '文件/報價單.docx': '<p><b>報價單</b></p><p>品名：辦公椅　數量：10　單價：2,500</p>',
    '文件/年度預算.xlsx': '',
    '文件/旅遊計畫': null,
    '文件/旅遊計畫/行程表.txt': '第一天：台中 → 日月潭\n第二天：清境農場\n第三天：返家',
    '圖片/日月潭.jpg': 'lake', '圖片/阿里山日出.jpg': 'sunrise', '圖片/家人合照.png': 'family',
    '音樂/輕音樂.mp3': '', '影片/畢業典禮.mp4': '',
    '下載/產品型錄.pdf': '', '下載/照片備份.zip': ['海邊.jpg', '夕陽.jpg', '說明.txt'],
    '下載/讀卡機驅動程式.exe': '',
    '桌面/購物清單.txt': '牛奶\n雞蛋\n吐司\n青菜',
  };

  // ================================================================ 預設狀態
  function freshState(opt) {
    opt = opt || {};
    return {
      v: 1, device: opt.device || 'pc', scene: opt.scene || 'desktop', lid: true,
      fs: {}, recycle: [], clip: null, seq: 1, z: 10,
      wins: [], focus: 0,
      ui: { start: false, qs: false, wifiList: false, cal: false, menu: null, usbMenu: false, search: false, searchText: '', project: false, kb: false, startAll: false, power: false, userMenu: false, toast: null, dlg: null, snip: null },
      set: {
        theme: 'light', wallpaper: 'bloom', iconSize: 'medium', align: 'center', brightness: 80, volume: 50, mute: false,
        wifi: true, wifiNet: 'Home-WiFi', bt: false, btDevices: [], airplane: false, night: false, scale: 125, res: '1920 × 1080', orient: '橫向',
        display: 'single', project: '僅電腦螢幕', primary: 'left', speed: 10, wheel: 3, autoTime: true, tz: '(UTC+08:00) 台北',
        showExt: false, showHidden: false, sortBy: 'name', saver: false, sound: true,
      },
      usb: 'out', pin: '1234', userName: '學員', users: [{ name: '學員', type: '系統管理員', me: true }],
      apps: ['explorer', 'edge', 'notepad', 'writer', 'settings', 'security', 'snip', 'taskmgr', 'calc', 'photos', 'store'],
      tbPinned: ['explorer', 'edge', 'notepad', 'store'],
      update: { state: 'pending' }, scan: { state: 'idle', kind: '', pct: 0, last: '', found: [] }, firewall: true,
      hung: false, snipCount: 0, deskSel: [], edge: { downloads: [] }, net: { ip: '192.168.1.23' },
    };
  }
  Win11.freshState = freshState;

  // ================================================================ 建立模擬器
  Win11.create = function (host, opt) {
    opt = opt || {};
    const sim = { host, opt, st: opt.state ? JSON.parse(JSON.stringify(opt.state)) : freshState(opt), listeners: [], scale: 1, playing: false, mute: !!opt.mute };
    const st0 = sim.st;
    if (!opt.state) { ensureRoots(sim); applyFiles(sim, Win11.SAMPLE_FILES); }
    if (!st0.ui) st0.ui = freshState().ui;

    const root = document.createElement('div');
    root.className = 'w11-wrap';
    root.innerHTML = '<div class="w11" tabindex="0"><div class="w11-screen"></div><div class="w11-strip"></div><div class="w11-cursor"></div><div class="w11-say"></div></div>';
    host.innerHTML = '';
    host.append(root);
    sim.root = root;
    sim.box = root.firstChild;
    sim.screen = sim.box.querySelector('.w11-screen');
    sim.strip = sim.box.querySelector('.w11-strip');
    sim.cursor = sim.box.querySelector('.w11-cursor');
    sim.sayBox = sim.box.querySelector('.w11-say');
    sim.cursorPos = { x: W / 2, y: H / 2 };

    // ---------------------------------------------------------------- 縮放到容器大小
    const fit = () => {
      const w = host.clientWidth || W;
      const maxH = opt.maxHeight || 99999;
      sim.scale = Math.min(w / W, maxH / (H + STRIP), 1.6);
      sim.box.style.transform = 'scale(' + sim.scale + ')';
      root.style.height = Math.ceil((H + STRIP) * sim.scale) + 'px';
      root.style.width = Math.ceil(W * sim.scale) + 'px';
    };
    sim.fit = fit;
    if (global.ResizeObserver) { sim.ro = new ResizeObserver(fit); sim.ro.observe(host); }
    fit();

    sim.on = (fn) => { sim.listeners.push(fn); return () => { sim.listeners = sim.listeners.filter((x) => x !== fn); }; };
    sim.emit = (ev) => {
      if (ev.t && !ev.l) ev.l = labelOf(sim, ev.t);
      for (const fn of sim.listeners.slice()) { try { fn(ev, sim); } catch (e) { console.error(e); } }
    };
    sim.render = () => render(sim);
    sim.act = (a, t, info) => act(sim, a, t, info || {});
    sim.check = (c) => check(sim, c);
    sim.serialize = () => JSON.stringify(sim.st);
    sim.destroy = () => { sim.dead = true; clearInterval(sim.markT); if (sim.ro) sim.ro.disconnect(); clearInterval(sim.clockT); clearTimeout(sim.pend); (sim.timers || []).forEach(clearTimeout); root.remove(); };
    sim.later = (fn, ms) => { const id = setTimeout(() => { if (!sim.dead) fn(); }, sim.fast ? Math.min(ms, 60) : ms); (sim.timers = sim.timers || []).push(id); return id; };
    sim.toast = (title, body, icon) => { sim.st.ui.toast = { title, body, icon: icon || '🔔', at: Date.now() }; render(sim); sim.later(() => { if (sim.st.ui.toast && Date.now() - sim.st.ui.toast.at > 3500) { sim.st.ui.toast = null; render(sim); } }, 3800); };
    sim.say = (text, ms) => {
      sim.sayBox.textContent = text || '';
      sim.sayBox.classList.toggle('on', !!text);
      clearTimeout(sim.sayT);
      if (text && ms) sim.sayT = setTimeout(() => sim.sayBox.classList.remove('on'), ms);
    };
    sim.fs = {
      get: (p) => sim.st.fs[p], exists: (p) => !!sim.st.fs[p], list: (d) => listDir(sim, d),
      read: (p) => (sim.st.fs[p] || {}).text, write: (p, text) => writeFile(sim, p, text),
    };
    sim.setup = (sc) => { setupScenario(sim, sc || {}); render(sim); };
    sim.reset = (sc) => { sim.st = freshState({ device: (sc && sc.device) || sim.st.device }); applyFiles(sim, Win11.SAMPLE_FILES); setupScenario(sim, sc || {}); render(sim); };
    sim.find = (t) => findEl(sim, t);
    sim.label = (t) => labelOf(sim, t);
    /** 用紅色聚光框指出某個目標（講解、提示用）；t 為空就取消 */
    sim.mark = (t) => {
      clearInterval(sim.markT);
      sim.box.querySelectorAll('.w11-mark').forEach((m) => m.remove());
      if (!t) return false;
      const m = document.createElement('div');
      m.className = 'w11-mark';
      const place = () => {
        const el = findEl(sim, t);
        if (!el || !el.offsetParent) { m.style.display = 'none'; return; }
        const br = sim.box.getBoundingClientRect(), r = el.getBoundingClientRect(), k = sim.scale || 1;
        Object.assign(m.style, { display: '', left: ((r.left - br.left) / k - 6) + 'px', top: ((r.top - br.top) / k - 6) + 'px', width: (r.width / k + 12) + 'px', height: (r.height / k + 12) + 'px' });
      };
      sim.box.append(m);
      place();
      sim.markT = setInterval(() => { if (sim.dead) clearInterval(sim.markT); else place(); }, 300);
      return !!findEl(sim, t);
    };
    sim.win = (app) => sim.st.wins.find((w) => w.app === app && w.state !== 'closed');
    sim.focused = () => sim.st.wins.find((w) => w.id === sim.st.focus && w.state !== 'min');
    sim.openApp = (app, data) => openApp(sim, app, data);

    bindInput(sim);
    sim.clockT = setInterval(() => { const c = sim.screen.querySelector('.tb-clock .tm'); if (c) c.textContent = clock().t; }, 15000);
    render(sim);
    return sim;
  };

  // ================================================================ 題目情境
  function ensureRoots(sim) { for (const [n] of LOCS) if (!sim.st.fs[n]) mkdir(sim, n); }
  function applyFiles(sim, files) {
    ensureRoots(sim);
    for (const [p, v] of Object.entries(files || {})) {
      if (v === null) mkdir(sim, p);
      else if (Array.isArray(v)) writeFile(sim, p, '', { zip: v });
      else if (v && typeof v === 'object') writeFile(sim, p, v.text || '', v);
      else writeFile(sim, p, v);
    }
  }
  function setupScenario(sim, sc) {
    const st = sim.st;
    if (sc.device) st.device = sc.device;
    if (sc.clean) { st.fs = {}; applyFiles(sim, Win11.SAMPLE_FILES); }
    if (sc.files) applyFiles(sim, sc.files);
    for (const p of sc.remove || []) removeNode(sim, p);
    if (sc.set) Object.assign(st.set, sc.set);
    if (sc.usb) { st.usb = sc.usb; if (sc.usb === 'in') ensureUsb(sim); }
    if (sc.recycle) for (const p of sc.recycle) { if (st.fs[p]) deleteNode(sim, p, true); }
    if (sc.hung) st.hung = true;
    if (sc.update) st.update = { state: sc.update };
    if (sc.scan) st.scan = Object.assign({ state: 'idle', kind: '', pct: 0, last: '', found: [] }, sc.scan);
    if (sc.users) st.users = sc.users;
    if (sc.pin) st.pin = String(sc.pin);
    if (sc.userName) st.userName = sc.userName;
    if (sc.firewall !== undefined) st.firewall = !!sc.firewall;
    if (sc.apps) for (const a of sc.apps) if (!st.apps.includes(a)) st.apps.push(a);
    if (sc.noApps) st.apps = st.apps.filter((a) => !sc.noApps.includes(a));
    if (sc.tbPinned) st.tbPinned = sc.tbPinned.slice();
    if (sc.wifiNet !== undefined) st.set.wifiNet = sc.wifiNet;
    st.wins = []; st.focus = 0;
    st.ui = Object.assign(freshState().ui, {});
    if (sc.scene) st.scene = sc.scene;
    if (sc.scene === 'off' && st.device === 'laptop') st.lid = sc.lid !== false ? false : true;
    for (const w of sc.open || []) {
      const o = typeof w === 'string' ? { app: w } : w;
      openApp(sim, o.app, o.data || {}, true);
      if (o.state) sim.win(o.app).state = o.state;
    }
    if (sc.start) st.ui.start = true;
  }

  function node(sim, p) { return sim.st.fs[p]; }
  function mkdir(sim, p) {
    const parts = p.split('/');
    for (let i = 1; i <= parts.length; i++) {
      const q = parts.slice(0, i).join('/');
      if (!sim.st.fs[q]) sim.st.fs[q] = { name: parts[i - 1], type: 'dir', mtime: today(), hidden: false };
    }
    return sim.st.fs[p];
  }
  function writeFile(sim, p, text, extra) {
    const par = parentOf(p);
    if (par) mkdir(sim, par);
    const ext = extOf(p);
    const old = sim.st.fs[p];
    const n = Object.assign(old || { name: baseOf(p), type: 'file', hidden: false }, { text: text == null ? '' : text, mtime: today() }, extra || {});
    n.size = n.size || sizeGuess(ext, n.text);
    if (extra && extra.size) n.size = extra.size;
    sim.st.fs[p] = n;
    return n;
  }
  function sizeGuess(ext, text) {
    const k = { jpg: 2400, png: 1800, mp3: 4200, mp4: 58000, pdf: 860, docx: 24, xlsx: 18, exe: 3200, zip: 5100 }[ext];
    return k || Math.max(1, Math.ceil(String(text || '').length * 3 / 1024));
  }
  function listDir(sim, d) {
    const out = [];
    const pre = d ? d + '/' : '';
    for (const p of Object.keys(sim.st.fs)) {
      if (p.startsWith(pre) && !p.slice(pre.length).includes('/') && p !== d) out.push(p);
    }
    const st = sim.st;
    return out.filter((p) => st.set.showHidden || !st.fs[p].hidden).sort((a, b) => {
      const A = st.fs[a], B = st.fs[b];
      if ((A.type === 'dir') !== (B.type === 'dir')) return A.type === 'dir' ? -1 : 1;
      if (st.set.sortBy === 'size') return (B.size || 0) - (A.size || 0);
      if (st.set.sortBy === 'date') return String(B.mtime).localeCompare(String(A.mtime));
      return A.name.localeCompare(B.name, 'zh-Hant');
    });
  }
  function subtree(sim, p) { return Object.keys(sim.st.fs).filter((q) => q === p || q.startsWith(p + '/')); }
  function removeNode(sim, p) { for (const q of subtree(sim, p)) delete sim.st.fs[q]; }
  function uniqueName(sim, dir, name) {
    const pre = dir ? dir + '/' : '';
    if (!sim.st.fs[pre + name]) return name;
    const m = /^(.*?)(\.[^.]+)?$/.exec(name);
    for (let k = 2; k < 99; k++) {
      const n2 = m[1] + ' (' + k + ')' + (m[2] || '');
      if (!sim.st.fs[pre + n2]) return n2;
    }
    return name;
  }
  function copyNode(sim, from, toDir, move) {
    const name = uniqueName(sim, toDir, baseOf(from));
    const dest = (toDir ? toDir + '/' : '') + name;
    const items = subtree(sim, from);
    for (const q of items) {
      const nq = dest + q.slice(from.length);
      sim.st.fs[nq] = JSON.parse(JSON.stringify(sim.st.fs[q]));
      if (q === from) sim.st.fs[nq].name = name;
    }
    if (move) for (const q of items) delete sim.st.fs[q];
    return dest;
  }
  function deleteNode(sim, p, quiet) {
    const items = subtree(sim, p).map((q) => [q, sim.st.fs[q]]);
    sim.st.recycle.push({ from: p, name: baseOf(p), items, at: today() });
    removeNode(sim, p);
    if (!quiet) sim.emit({ a: 'fs', op: 'delete', path: p, t: 'fs:' + p, l: baseOf(p) });
  }
  function ensureUsb(sim) {
    if (!sim.st.fs.USB) sim.st.fs.USB = { name: 'USB 隨身碟 (E:)', type: 'dir', mtime: today(), drive: true };
    if (!sim.st.fs['USB/作業']) mkdir(sim, 'USB/作業');
  }
  Win11.fsOps = { mkdir, writeFile, copyNode, deleteNode, removeNode, uniqueName, listDir, subtree };

  // ================================================================ 開啟程式、視窗
  function openApp(sim, app, data, quiet) {
    const st = sim.st;
    const A = Win11.apps[app];
    if (!A) return null;
    if (!st.apps.includes(app) && !A.always) return null;
    if (A.single) {
      const w0 = sim.win(app);
      if (w0) {
        if (data && A.reopen) A.reopen(w0, data, sim);
        if (w0.state === 'min') w0.state = w0.prev || 'normal';
        focusWin(sim, w0.id);
        return w0;
      }
    }
    const n = st.wins.filter((w) => w.state !== 'closed').length;
    const size = A.size || [860, 520];
    const w = { id: st.seq++, app, state: A.startMax ? 'max' : 'normal', x: 150 + (n % 5) * 34, y: 50 + (n % 5) * 28, w: size[0], h: size[1], z: ++st.z, d: {} };
    if (A.init) A.init(w, data || {}, sim);
    st.wins.push(w);
    st.focus = w.id;
    closePopups(st);
    if (!quiet) sim.emit({ a: 'open', t: 'app:' + app, l: A.name, app });
    return w;
  }
  function focusWin(sim, id) {
    const w = sim.st.wins.find((x) => x.id === id);
    if (!w) return;
    w.z = ++sim.st.z;
    sim.st.focus = id;
  }
  function closeWin(sim, w) {
    sim.st.wins = sim.st.wins.filter((x) => x !== w);
    const top = sim.st.wins.filter((x) => x.state !== 'min').sort((a, b) => b.z - a.z)[0];
    sim.st.focus = top ? top.id : 0;
    sim.emit({ a: 'close', t: 'app:' + w.app, l: (Win11.apps[w.app] || {}).name, app: w.app });
  }
  Win11.closeWin = closeWin;
  function closePopups(st) {
    Object.assign(st.ui, { start: false, qs: false, wifiList: false, cal: false, menu: null, usbMenu: false, search: false, project: false, power: false, userMenu: false, startAll: false });
  }
  Win11.closePopups = closePopups;

  // ================================================================ 判斷狀態（題目檢查）
  function check(sim, c) {
    if (!c) return true;
    const st = sim.st;
    if (Array.isArray(c)) return c.every((x) => check(sim, x));
    if (c.all) return c.all.every((x) => check(sim, x));
    if (c.any) return c.any.some((x) => check(sim, x));
    if (c.not) return !check(sim, c.not);
    if (c.exists !== undefined) return !!st.fs[c.exists] && (c.type ? st.fs[c.exists].type === c.type : true);
    if (c.missing !== undefined) return !st.fs[c.missing];
    if (c.hidden !== undefined) return !!(st.fs[c.hidden] || {}).hidden;
    if (c.visible !== undefined) return !!st.fs[c.visible] && !st.fs[c.visible].hidden;
    if (c.inRecycle !== undefined) return st.recycle.some((r) => r.name === c.inRecycle);
    if (c.recycleEmpty) return !st.recycle.length;
    if (c.fileHas) { const n = st.fs[c.fileHas.path]; return !!n && String(n.text || '').replace(/\r/g, '').includes(c.fileHas.text); }
    if (c.zipHas) { const n = st.fs[c.zipHas.path]; return !!n && (n.zip || []).includes(c.zipHas.name); }
    if (c.set) return Object.entries(c.set).every(([k, v]) => cmp(st.set[k], v));
    if (c.open) return !!sim.win(c.open);
    if (c.closed) return !sim.win(c.closed);
    if (c.focus) { const w = sim.focused(); return !!w && w.app === c.focus; }
    if (c.win) { const w = sim.win(c.win.app); return !!w && (!c.win.state || w.state === c.win.state); }
    if (c.scene) return st.scene === c.scene;
    if (c.usb) return st.usb === c.usb;
    if (c.ui) return Object.entries(c.ui).every(([k, v]) => cmp(st.ui[k], v));
    if (c.exPath !== undefined) { const w = sim.win('explorer'); return !!w && w.d.path === c.exPath; }
    if (c.exSel) { const w = sim.win('explorer'); return !!w && (w.d.sel || []).includes(c.exSel); }
    if (c.exSelCount !== undefined) { const w = sim.win('explorer'); return !!w && cmp((w.d.sel || []).length, c.exSelCount); }
    if (c.deskSel) return (st.deskSel || []).includes(c.deskSel);
    if (c.npText !== undefined) { const w = sim.win('notepad'); return !!w && String(w.d.text || '').replace(/\r/g, '').includes(c.npText); }
    if (c.npFile !== undefined) { const w = sim.win('notepad'); return !!w && w.d.file === c.npFile && !w.d.dirty; }
    if (c.wrText !== undefined) { const w = sim.win('writer'); return !!w && textOf(w.d.html).includes(c.wrText); }
    if (c.wrFmt) { const w = sim.win('writer'); return !!w && fmtHas(w.d.html, c.wrFmt); }
    if (c.wrFile !== undefined) { const w = sim.win('writer'); return !!w && w.d.file === c.wrFile && !w.d.dirty; }
    if (c.page) { const w = sim.win(c.page.app); return !!w && w.d.page === c.page.page; }
    if (c.scan) return cmp(st.scan.state, c.scan) || (c.scan === 'done' && st.scan.state === 'clean');
    if (c.threats !== undefined) return cmp(st.fs ? Object.values(st.fs).filter((n) => n.threat).length : 0, c.threats);
    if (c.update) return st.update.state === c.update;
    if (c.app !== undefined) return st.apps.includes(c.app);
    if (c.noApp !== undefined) return !st.apps.includes(c.noApp);
    if (c.tbPinned) return st.tbPinned.includes(c.tbPinned);
    if (c.user) return st.users.some((u) => u.name === c.user && (!c.type || u.type === c.type));
    if (c.bt) return st.set.btDevices.includes(c.bt);
    if (c.hung !== undefined) return st.hung === c.hung;
    if (c.edge) { const w = sim.win('edge'); return !!w && Object.entries(c.edge).every(([k, v]) => cmp(w.d[k], v)); }
    if (c.download) return st.edge.downloads.includes(c.download);
    if (c.calc !== undefined) { const w = sim.win('calc'); return !!w && String(w.d.disp) === String(c.calc); }
    if (c.snips !== undefined) return cmp(st.snipCount, c.snips);
    if (c.npCount) { const w = sim.win('notepad'); return !!w && String(w.d.text || '').split(c.npCount.text).length - 1 >= c.npCount.n; }
    if (c.fileCount) { const n = st.fs[c.fileCount.path]; return !!n && String(n.text || '').split(c.fileCount.text).length - 1 >= c.fileCount.n; }
    if (c.st) return Object.entries(c.st).every(([k, v]) => cmp(st[k], v));
    if (c.fav) { const w = sim.win('edge'); return !!w && (w.d.favs || []).includes(c.fav); }
    if (c.clip) return !!st.clip && st.clip.op === c.clip.op && (!c.clip.path || st.clip.paths.includes(c.clip.path));
    return false;
  }
  function cmp(a, v) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      if ('gte' in v && !(Number(a) >= v.gte)) return false;
      if ('lte' in v && !(Number(a) <= v.lte)) return false;
      if ('ne' in v && a === v.ne) return false;
      return true;
    }
    return a === v || String(a) === String(v);
  }
  function textOf(html) { const d = document.createElement('div'); d.innerHTML = html || ''; return d.textContent.replace(/\u00a0/g, ' '); }
  function fmtHas(html, f) {
    const d = document.createElement('div'); d.innerHTML = html || '';
    const tagFor = { bold: 'b,strong', italic: 'i,em', underline: 'u' };
    for (const [k, txt] of Object.entries(f)) {
      if (k === 'center') { if (![...d.querySelectorAll('[style*="center"],div[align="center"],p[align="center"]')].some((e) => e.textContent.includes(txt))) return false; continue; }
      if (k === 'size') { if (![...d.querySelectorAll('font[size]')].some((e) => Number(e.getAttribute('size')) >= 5 && e.textContent.includes(f.size))) return false; continue; }
      if (k === 'color') { if (![...d.querySelectorAll('font[color],[style*="color"]')].some((e) => e.textContent.includes(txt))) return false; continue; }
      const sel = tagFor[k];
      if (!sel) return false;
      if (![...d.querySelectorAll(sel)].some((e) => e.textContent.includes(txt))) return false;
    }
    return true;
  }

  // ================================================================ 標籤（中文名稱，給提示用）
  const LABELS = {
    'hw:power': '主機的電源按鈕', 'hw:monitor': '螢幕', 'hw:monitor-power': '螢幕的電源按鈕', 'hw:laptop-power': '筆電的電源鍵', 'hw:lid': '筆電上蓋',
    'hw:tower': '主機', 'hw:keyboard': '筆電鍵盤', 'hw:touchpad': '觸控板', lock: '鎖定畫面', pin: 'PIN 輸入框', 'pin:ok': '登入箭頭',
    desk: '桌面空白處', 'tb:start': '開始按鈕', 'tb:search': '搜尋', 'tb:taskview': '工作檢視', 'tb:widgets': '小工具', 'tb:tray:net': '網路／音量／電池（快速設定）',
    'tb:clock': '日期與時間', 'tb:usb': '安全地移除硬體圖示', 'tb:showdesk': '顯示桌面（工作列最右邊）', 'tb:notif': '通知',
    'start:power': '電源按鈕（開始功能表右下角）', 'start:user': '使用者帳戶', 'start:all': '全部', 'start:search': '開始功能表的搜尋方塊',
    'power:sleep': '睡眠', 'power:shutdown': '關機', 'power:restart': '重新啟動', 'user:lock': '鎖定', 'user:signout': '登出',
    'qs:wifi': 'Wi-Fi 按鈕', 'qs:wifi-more': 'Wi-Fi 旁邊的箭頭（選擇網路）', 'qs:bt': '藍牙按鈕', 'qs:airplane': '飛航模式', 'qs:brightness': '亮度滑桿', 'qs:volume': '音量滑桿', 'qs:settings': '所有設定', 'qs:night': '夜間光線', 'qs:mute': '靜音（喇叭圖示）',
    'icon:recycle': '資源回收筒', 'icon:thispc': '本機', 'usb:stick': 'USB 隨身碟', 'usb:port': '主機的 USB 插孔', 'usb:eject': '退出 USB 隨身碟',
    'kb:toggle': '虛擬鍵盤', 'mouse:diagram': '滑鼠',
  };
  function labelOf(sim, t) {
    if (!t) return '';
    if (LABELS[t]) return LABELS[t];
    const el = findEl(sim, t);
    if (el && el.dataset.l) return el.dataset.l;
    let m;
    if ((m = /^icon:(.+)$/.exec(t))) return '「' + baseOf(m[1]) + '」圖示';
    if ((m = /^ex:item:(.+)$/.exec(t))) return '「' + baseOf(m[1]) + '」';
    if ((m = /^(?:start|tb):app:(.+)$/.exec(t))) return '「' + ((Win11.apps[m[1]] || {}).name || m[1]) + '」';
    if ((m = /^key:(.+)$/.exec(t))) return keyLabel(m[1]);
    return t;
  }
  Win11.keyLabel = keyLabel;
  function keyLabel(k) {
    const map = { win: '⊞ Windows', ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift', del: 'Delete', esc: 'Esc', enter: 'Enter', tab: 'Tab', f2: 'F2', prtsc: 'PrtSc', left: '←', right: '→', up: '↑', down: '↓', space: '空白鍵' };
    return String(k).split('+').map((x) => map[x] || x.toUpperCase()).join(' ＋ ');
  }
  function findEl(sim, t) {
    try { return sim.box.querySelector('[data-t="' + String(t).replace(/"/g, '\\"') + '"]'); } catch (e) { return null; }
  }

  // ================================================================ 畫面
  const WALL = {
    bloom: 'radial-gradient(ellipse at 50% 120%, #1e6fd9 0%, #0b3a8a 35%, #071d4a 70%), #0b2a66',
    sunset: 'linear-gradient(160deg,#ffb36b 0%,#ef6d6d 45%,#6b3fa0 100%)',
    forest: 'linear-gradient(170deg,#9bd3a3 0%,#2f7d5b 50%,#173d34 100%)',
    ocean: 'linear-gradient(180deg,#8fd3fe 0%,#2b8bd6 55%,#0d3f7a 100%)',
    dark: 'radial-gradient(ellipse at 50% 110%, #3a3f5c 0%, #15172a 70%)',
    lake: 'linear-gradient(180deg,#a9d6ff 0%,#5fa8e8 40%,#2f7b5a 60%,#2a5d6e 100%)',
    sunrise: 'linear-gradient(180deg,#2b3a67 0%,#f6a35b 55%,#5b7d4a 80%,#2f4a2a 100%)',
    family: 'linear-gradient(135deg,#ffd7a8 0%,#f3a6b9 50%,#a7c7ff 100%)',
  };
  Win11.WALL = WALL;
  Win11.WALL_NAMES = { bloom: '藍色光芒', sunset: '夕陽', forest: '森林', ocean: '海洋', dark: '夜色' };

  function clock() {
    const d = new Date();
    return { t: pad(d.getHours()) + ':' + pad(d.getMinutes()), d: d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate(), wd: '日一二三四五六'[d.getDay()] };
  }

  function render(sim) {
    if (sim.dead) return;
    const st = sim.st;
    // 保留輸入框焦點與游標位置
    const ae = document.activeElement;
    let keep = null;
    if (ae && sim.box.contains(ae) && ae.dataset && ae.dataset.t && /INPUT|TEXTAREA/.test(ae.tagName)) keep = { t: ae.dataset.t, s: ae.selectionStart, e: ae.selectionEnd };
    // 文書處理的編輯區：重畫時把原本的元素搬回去，保留游標與選取範圍
    let ceKeep = null;
    const ce = sim.box.querySelector('[contenteditable][data-t]');
    if (ce) { const sl = window.getSelection(); ceKeep = { el: ce, focused: ae === ce, range: sl.rangeCount && ce.contains(sl.anchorNode) ? sl.getRangeAt(0).cloneRange() : null }; }
    sim.box.classList.toggle('dark', st.set.theme === 'dark');
    sim.box.classList.toggle('laptop', st.device === 'laptop');
    sim.screen.innerHTML = renderScreen(sim);
    sim.screen.style.filter = st.scene === 'desktop' && st.set.brightness < 100 ? 'brightness(' + (0.45 + st.set.brightness / 180) + ')' : '';
    renderStripOnly(sim);
    // 文書處理的內容（contenteditable）另外放，避免被轉義
    for (const w of st.wins) {
      const A = Win11.apps[w.app];
      if (A && A.after) A.after(w, sim);
    }
    if (ceKeep) {
      const ph = findEl(sim, ceKeep.el.dataset.t);
      if (ph && ph !== ceKeep.el) {
        ph.replaceWith(ceKeep.el);
        if (ceKeep.focused) ceKeep.el.focus();
        if (ceKeep.range) { const sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(ceKeep.range); }
        for (const w of st.wins) { const A = Win11.apps[w.app]; if (A && A.after) A.after(w, sim); }
      }
    }
    if (keep) {
      const el = findEl(sim, keep.t);
      if (el) { el.focus(); try { if (keep.s != null) el.setSelectionRange(keep.s, keep.e); } catch (e) { /* 有些輸入框不支援選取範圍 */ } }
    }
  }
  function renderStripOnly(sim) { sim.strip.innerHTML = renderStrip(sim); }
  const BTN_TXT = { left: '按了左鍵', right: '按了右鍵', dbl: '連按兩下左鍵', wheel: '滾輪', drag: '按住左鍵拖曳' };
  function updMouse(sim, kind) {
    sim.st.lastBtn = kind;
    const m = sim.strip.querySelector('.hw-mouse');
    if (!m) return;
    m.className = 'hw-mouse b-' + kind;
    const tx = m.querySelector('.mtxt'); if (tx) tx.textContent = BTN_TXT[kind] || '滑鼠';
  }

  function renderScreen(sim) {
    const st = sim.st;
    if (st.scene === 'off') return renderOff(sim);
    if (st.scene === 'booting' || st.scene === 'restarting') return '<div class="w11-boot"><div class="logo4"><i></i><i></i><i></i><i></i></div><div class="spin">' + '<b></b>'.repeat(6) + '</div><p>' + (st.scene === 'restarting' ? '正在重新啟動' : '') + '</p></div>';
    if (st.scene === 'shutting') return '<div class="w11-boot dim"><div class="spin">' + '<b></b>'.repeat(6) + '</div><p>' + esc(st.bootMsg || '正在關機') + '</p></div>';
    if (st.scene === 'updating') return '<div class="w11-boot blue"><div class="spin">' + '<b></b>'.repeat(6) + '</div><p>正在處理更新 ' + (st.updPct || 0) + '%<br>請勿關閉電腦</p></div>';
    if (st.scene === 'sleep') return '<div class="w11-sleep"' + attr('wake', '睡眠中的螢幕') + '><p>💤 睡眠中…<br><small>按一下滑鼠或任意鍵喚醒電腦</small></p></div>';
    if (st.scene === 'lock') return renderLock(sim);
    if (st.scene === 'login') return renderLogin(sim);
    if (st.scene === 'welcome') return '<div class="w11-lock blur" style="background:' + WALL[st.set.wallpaper] + '"><div class="w11-login"><div class="avatar big">👤</div><h2>歡迎</h2><div class="spin">' + '<b></b>'.repeat(6) + '</div></div></div>';
    return renderDesktop(sim);
  }

  function renderOff(sim) {
    const st = sim.st;
    if (st.device === 'laptop') {
      if (!st.lid) return '<div class="hw-scene"><div class="laptop-closed"' + attr('hw:lid', '筆電上蓋') + '><span>小柯筆電</span><small>（上蓋闔著）</small></div><p class="hw-tip">筆電：先打開上蓋</p></div>';
      return '<div class="hw-scene"><div class="laptop-open"><div class="lp-screen"' + attr('hw:monitor', '筆電螢幕') + '></div><div class="lp-deck"' + attr('hw:keyboard', '筆電鍵盤') + '><div class="lp-keys">' +
        '<i></i>'.repeat(14) + '<b' + attr('hw:laptop-power', '電源鍵（鍵盤右上角）') + '>⏻</b>' + '</div><div class="lp-pad"' + attr('hw:touchpad', '觸控板') + '></div></div></div></div>';
    }
    return '<div class="hw-scene"><div class="pc-monitor"><div class="mon-screen"' + attr('hw:monitor', '螢幕') + '></div><div class="mon-chin"><span' + attr('hw:monitor-power', '螢幕的電源按鈕') + '>⏻</span></div><div class="mon-stand"></div></div>' +
      '<div class="pc-tower"' + attr('hw:tower', '主機機殼') + '><div class="tw-bay"></div><div class="tw-bay"></div><button class="tw-power"' + attr('hw:power', '主機的電源按鈕') + '>⏻</button><div class="tw-usb"><i></i><i></i></div><div class="tw-led"></div></div></div>';
  }
  function renderLock(sim) {
    const c = clock();
    return '<div class="w11-lock" style="background:' + WALL[sim.st.set.wallpaper] + '"' + attr('lock', '鎖定畫面') + '><div class="lk-time">' + c.t + '</div><div class="lk-date">' + c.d + ' 星期' + c.wd + '</div><div class="lk-tip">按一下畫面、或按任意鍵就能登入</div></div>';
  }
  function renderLogin(sim) {
    const st = sim.st;
    return '<div class="w11-lock blur" style="background:' + WALL[st.set.wallpaper] + '"><div class="w11-login"><div class="avatar big">👤</div><h2>' + esc(st.userName) + '</h2>' +
      '<div class="pinrow"><input type="password" maxlength="8" placeholder="PIN" autocomplete="off"' + attr('pin', 'PIN 輸入框') + ' value="' + esc(st.ui.pinVal || '') + '"><button' + attr('pin:ok', '登入箭頭') + '>→</button></div>' +
      (st.ui.pinErr ? '<p class="pinerr">PIN 不正確，請再試一次。</p>' : '<p class="pinhint">輸入 PIN 後按 Enter 或右邊的箭頭</p>') + '</div>' +
      '<div class="lk-corner">🌐 🔈 ⏻</div></div>';
  }

  function renderDesktop(sim) {
    const st = sim.st, ui = st.ui;
    const ico = { small: 52, medium: 74, large: 104 }[st.set.iconSize] || 74;
    let html = '<div class="w11-desk icon-' + st.set.iconSize + '" style="background:' + WALL[st.set.wallpaper] + '"' + attr('desk', '桌面空白處') + ' data-drop="桌面">';
    // 桌面圖示
    const icons = [['icon:recycle', '🗑️' + (st.recycle.length ? '' : ''), '資源回收筒', 'recycle'], ['icon:thispc', '💻', '本機', null]];
    for (const p of listDir(sim, '桌面')) icons.push(['icon:' + p, Win11.iconOf(st.fs[p]), dispName(sim, p), p]);
    html += '<div class="desk-icons" style="grid-auto-rows:' + (ico + 34) + 'px;grid-template-columns:repeat(auto-fill,' + (ico + 24) + 'px)">';
    for (const [t, ic, name, p] of icons) {
      const sel = st.deskSel.includes(t) ? ' sel' : '';
      const ren = ui.deskRename === p && p && p !== 'recycle';
      html += '<div class="d-icon' + sel + (st.fs[p] && st.fs[p].hidden ? ' ghost' : '') + '"' + attr(t, '「' + name + '」圖示') + ' data-drag="1"' + (p === 'recycle' ? ' data-drop="♻"' : st.fs[p] && st.fs[p].type === 'dir' ? ' data-drop="' + esc(p) + '"' : '') + '>' +
        '<span class="gl" style="font-size:' + Math.round(ico * 0.58) + 'px">' + (p === 'recycle' ? (st.recycle.length ? '🗑️' : '🗑️') : ic) + '</span>' +
        (ren ? '<input class="ren"' + attr('desk:rename-input', '名稱輸入框') + ' value="' + esc(baseOf(p)) + '">' : '<span class="nm">' + esc(name) + '</span>') + '</div>';
    }
    html += '</div>';
    // 視窗
    const wins = st.wins.slice().sort((a, b) => a.z - b.z);
    for (const w of wins) if (w.state !== 'min') html += renderWin(sim, w);
    html += '</div>';
    html += renderTaskbar(sim);
    if (ui.start) html += renderStart(sim);
    if (ui.search) html += renderSearch(sim);
    if (ui.qs) html += renderQS(sim);
    if (ui.cal) html += renderCal(sim);
    if (ui.usbMenu) html += '<div class="w11-pop usb-pop"><div class="mi"' + attr('usb:eject', '退出 USB 隨身碟 (E:)') + '>⏏ 退出 USB 隨身碟 (E:)</div><div class="mi muted">開啟裝置和印表機</div></div>';
    if (ui.project) html += renderProject(sim);
    if (ui.menu) html += renderMenu(sim, ui.menu);
    if (ui.dlg) html += renderDlg(sim, ui.dlg);
    if (ui.snip) html += '<div class="snip-overlay"' + attr('snip:area', '要擷取的範圍（按住左鍵拖曳）') + ' data-drag="1"><div class="snip-bar">✂ 按住滑鼠左鍵，拖曳出要擷取的範圍（按 Esc 取消）</div>' + (ui.snip.r ? '<div class="snip-rect" style="left:' + ui.snip.r[0] + 'px;top:' + ui.snip.r[1] + 'px;width:' + ui.snip.r[2] + 'px;height:' + ui.snip.r[3] + 'px"></div>' : '') + '</div>';
    if (ui.toast) html += '<div class="w11-toast"><b>' + ui.toast.icon + ' ' + esc(ui.toast.title) + '</b><span>' + esc(ui.toast.body || '') + '</span></div>';
    if (ui.kb) html += renderKB(sim);
    return html;
  }
  function dispName(sim, p) {
    const n = sim.st.fs[p];
    if (!n) return baseOf(p);
    if (n.type === 'dir' || sim.st.set.showExt) return n.name;
    return n.name.replace(/\.[^.]+$/, '');
  }
  Win11.dispName = dispName;

  function renderWin(sim, w) {
    const A = Win11.apps[w.app];
    const st = sim.st;
    let style;
    if (w.state === 'max') style = 'left:0;top:0;width:' + W + 'px;height:' + (H - 48) + 'px';
    else if (w.state === 'snapL') style = 'left:0;top:0;width:' + W / 2 + 'px;height:' + (H - 48) + 'px';
    else if (w.state === 'snapR') style = 'left:' + W / 2 + 'px;top:0;width:' + W / 2 + 'px;height:' + (H - 48) + 'px';
    else style = 'left:' + w.x + 'px;top:' + w.y + 'px;width:' + w.w + 'px;height:' + w.h + 'px';
    const title = A.title ? A.title(w, sim) : A.name;
    const act = st.focus === w.id ? ' active' : '';
    return '<div class="w11-win ' + w.state + act + ' app-' + w.app + '" style="' + style + ';z-index:' + w.z + '"' + attr('win:' + w.app, '「' + A.name + '」視窗') + '>' +
      '<div class="w-title"' + attr('win:' + w.app + ':title', '「' + A.name + '」的標題列') + ' data-drag="1"><span class="w-ic">' + A.icon + '</span><span class="w-tt">' + esc(title) + '</span>' +
      '<span class="w-btns"><b' + attr('win:' + w.app + ':min', '最小化（－）') + '>─</b><b' + attr('win:' + w.app + ':max', w.state === 'normal' ? '最大化（□）' : '還原（❐）') + '>' + (w.state === 'normal' ? '☐' : '❐') + '</b>' +
      '<b class="x"' + attr('win:' + w.app + ':close', '關閉（×）') + '>✕</b></span>' + (st.ui.snapFor === w.id ? renderSnap(w) : '') + '</div>' +
      '<div class="w-body">' + A.render(w, sim) + '</div></div>';
  }
  function renderSnap(w) {
    return '<div class="snap-pop"><div class="sp2"><i' + attr('snap:' + w.app + ':L', '左半邊') + '></i><i' + attr('snap:' + w.app + ':R', '右半邊') + '></i></div><div class="sp2"><i class="full"' + attr('snap:' + w.app + ':max', '整個螢幕') + '></i></div></div>';
  }

  function renderTaskbar(sim) {
    const st = sim.st;
    const running = st.wins.map((w) => w.app);
    const apps = st.tbPinned.concat(running.filter((a, i) => !st.tbPinned.includes(a) && running.indexOf(a) === i));
    const c = clock();
    let html = '<div class="w11-tb align-' + st.set.align + '"><div class="tb-mid">' +
      '<div class="tb-btn start' + (st.ui.start ? ' on' : '') + '"' + attr('tb:start', '開始按鈕') + '><span class="logo4 sm"><i></i><i></i><i></i><i></i></span></div>' +
      '<div class="tb-btn search"' + attr('tb:search', '搜尋') + '>🔍<span>搜尋</span></div>' +
      '<div class="tb-btn"' + attr('tb:taskview', '工作檢視') + '>🗂️</div>';
    for (const a of apps) {
      const A = Win11.apps[a];
      if (!A) continue;
      const w = st.wins.find((x) => x.app === a);
      html += '<div class="tb-btn app' + (w ? ' run' : '') + (w && st.focus === w.id && w.state !== 'min' ? ' on' : '') + '"' + attr('tb:app:' + a, '工作列上的「' + A.name + '」') + ' title="' + esc(A.name) + '">' + A.icon + '</div>';
    }
    html += '</div><div class="tb-right">';
    if (st.usb === 'in') html += '<div class="tb-tray"' + attr('tb:usb', '安全地移除硬體圖示（USB）') + '>💾</div>';
    const net = st.set.airplane ? '✈️' : st.set.wifi && st.set.wifiNet ? '📶' : '🌐';
    const vol = st.set.mute || st.set.volume === 0 ? '🔇' : '🔊';
    html += '<div class="tb-tray net"' + attr('tb:tray:net', '網路／音量／電池（快速設定）') + '>' + net + ' ' + vol + (st.device === 'laptop' ? ' 🔋' : '') + '</div>';
    html += '<div class="tb-clock"' + attr('tb:clock', '日期與時間') + '><span class="tm">' + c.t + '</span><span>' + c.d + '</span></div>';
    html += '<div class="tb-showdesk"' + attr('tb:showdesk', '顯示桌面（工作列最右邊）') + '></div></div></div>';
    return html;
  }

  function renderStart(sim) {
    const st = sim.st;
    let html = '<div class="w11-start">';
    html += '<input class="st-search" placeholder="🔍 搜尋應用程式、設定與文件"' + attr('start:search', '開始功能表的搜尋方塊') + ' value="' + esc(st.ui.searchText || '') + '">';
    if (st.ui.searchText) return html + searchResults(sim, st.ui.searchText) + '</div>';
    if (st.ui.startAll) {
      html += '<div class="st-head"><b>全部</b><span class="pill"' + attr('start:back', '返回') + '>‹ 返回</span></div><div class="st-all">';
      for (const a of st.apps.slice().sort((x, y) => Win11.apps[x].name.localeCompare(Win11.apps[y].name, 'zh-Hant'))) html += '<div class="st-row"' + attr('start:app:' + a, '「' + Win11.apps[a].name + '」') + '><span>' + Win11.apps[a].icon + '</span>' + esc(Win11.apps[a].name) + '</div>';
      html += '</div>';
    } else {
      html += '<div class="st-head"><b>已釘選</b><span class="pill"' + attr('start:all', '全部') + '>全部 ›</span></div><div class="st-grid">';
      for (const a of st.apps) { const A = Win11.apps[a]; if (A && !A.hidden) html += '<div class="st-app"' + attr('start:app:' + a, '「' + A.name + '」') + '><span>' + A.icon + '</span><small>' + esc(A.name) + '</small></div>'; }
      html += '</div><div class="st-head"><b>建議</b></div><div class="st-rec">';
      for (const p of ['文件/會議紀錄.txt', '文件/報價單.docx'].filter((x) => st.fs[x])) html += '<div class="st-row"' + attr('start:file:' + p, '「' + baseOf(p) + '」') + '><span>' + Win11.iconOf(st.fs[p]) + '</span>' + esc(baseOf(p)) + '<small>最近</small></div>';
      html += '</div>';
    }
    html += '<div class="st-foot"><div class="st-user"' + attr('start:user', '使用者帳戶') + '><span class="avatar">👤</span>' + esc(st.userName) + '</div><div class="st-power"' + attr('start:power', '電源按鈕（開始功能表右下角）') + '>⏻</div></div>';
    if (st.ui.power) html += '<div class="w11-pop power-pop"><div class="mi"' + attr('power:sleep', '睡眠') + '>🌙 睡眠</div><div class="mi"' + attr('power:shutdown', '關機') + '>⏻ 關機</div><div class="mi"' + attr('power:restart', '重新啟動') + '>🔄 重新啟動</div></div>';
    if (st.ui.userMenu) html += '<div class="w11-pop user-pop"><div class="mi"' + attr('user:settings', '變更帳戶設定') + '>⚙️ 變更帳戶設定</div><div class="mi"' + attr('user:lock', '鎖定') + '>🔒 鎖定</div><div class="mi"' + attr('user:signout', '登出') + '>↪ 登出</div></div>';
    return html + '</div>';
  }
  function searchHits(sim, q) {
    const st = sim.st;
    q = String(q || '').trim();
    const hits = [];
    for (const a of st.apps) { const A = Win11.apps[a]; if (A.name.includes(q) || (A.kw || '').includes(q)) hits.push(['start:app:' + a, A.icon, A.name, '應用程式']); }
    const SET = [['顯示', 'display'], ['滑鼠', 'mouse'], ['藍牙', 'bluetooth'], ['Wi-Fi', 'wifi'], ['背景', 'background'], ['色彩', 'colors'], ['Windows Update', 'update'], ['新增使用者', 'accounts'], ['應用程式', 'apps'], ['日期和時間', 'time'], ['儲存體', 'storage']];
    for (const [n, pg] of SET) if (n.includes(q) || q.includes(n)) hits.push(['start:set:' + pg, '⚙️', n + '設定', '設定']);
    for (const p of Object.keys(st.fs)) if (st.fs[p].type !== 'dir' && st.fs[p].name.includes(q) && !st.fs[p].hidden) hits.push(['start:file:' + p, Win11.iconOf(st.fs[p]), st.fs[p].name, p.split('/')[0]]);
    return hits;
  }
  function searchResults(sim, q) {
    q = q.trim();
    const hits = searchHits(sim, q);
    if (!hits.length) return '<div class="st-empty">找不到「' + esc(q) + '」的結果</div>';
    return '<div class="st-results"><div class="st-head"><b>最符合的項目</b></div>' + hits.slice(0, 8).map((x) => '<div class="st-row"' + attr(x[0], '「' + x[2] + '」') + '><span>' + x[1] + '</span>' + esc(x[2]) + '<small>' + esc(x[3]) + '</small></div>').join('') + '</div>';
  }
  function renderSearch(sim) {
    return '<div class="w11-start search-mode"><input class="st-search" placeholder="🔍 在這裡輸入要搜尋的內容"' + attr('start:search', '搜尋方塊') + ' value="' + esc(sim.st.ui.searchText || '') + '">' + (sim.st.ui.searchText ? searchResults(sim, sim.st.ui.searchText) : '<div class="st-empty">輸入程式、檔案或設定的名稱，例如「記事本」「顯示」。</div>') + '</div>';
  }
  function renderQS(sim) {
    const s = sim.st.set;
    const tile = (t, ic, name, on, more) => '<div class="qs-tile' + (on ? ' on' : '') + '"><b' + attr(t, name + '按鈕') + '>' + ic + '</b>' + (more ? '<i' + attr(more, name + '旁邊的箭頭') + '>›</i>' : '') + '<small>' + esc(name === 'Wi-Fi' && on && s.wifiNet ? s.wifiNet : name) + '</small></div>';
    let html = '<div class="w11-qs"><div class="qs-grid">' +
      tile('qs:wifi', '📶', 'Wi-Fi', s.wifi && !s.airplane, 'qs:wifi-more') + tile('qs:bt', '🔷', '藍牙', s.bt, 'qs:bt-more') + tile('qs:airplane', '✈️', '飛航模式', s.airplane) +
      tile('qs:night', '🌙', '夜間光線', s.night) + tile('qs:access', '♿', '協助工具', false) + tile('qs:project', '🖥️', '投影', false) + '</div>';
    if (sim.st.ui.wifiList) {
      html += '<div class="qs-wifi"><div class="qs-h">‹ Wi-Fi</div>';
      for (const n of WIFI) {
        const cur = s.wifi && s.wifiNet === n.name;
        html += '<div class="wf-row' + (cur ? ' cur' : '') + '"' + attr('wifi:' + n.name, 'Wi-Fi 網路「' + n.name + '」') + '>📶 ' + esc(n.name) + (n.lock ? ' 🔒' : ' （開放）') + (cur ? '<small>已連線</small>' : '') + '</div>';
        if (sim.st.ui.wifiPick === n.name && !cur) {
          html += '<div class="wf-join">' + (n.lock && sim.st.ui.wifiStep === 'pw' ? '<input type="password" placeholder="輸入網路安全性金鑰"' + attr('wifi:pw', '網路密碼輸入框') + ' value="' + esc(sim.st.ui.wifiPw || '') + '"><button' + attr('wifi:next', '下一步') + '>下一步</button>' + (sim.st.ui.wifiErr ? '<p class="pinerr">密碼不正確</p>' : '') : '<label><input type="checkbox" checked> 自動連線</label><button' + attr('wifi:connect', '連線') + '>連線</button>') + '</div>';
        }
      }
      html += '</div>';
    }
    html += '<div class="qs-sl">🔆 <input type="range" min="0" max="100" value="' + s.brightness + '"' + attr('qs:brightness', '亮度滑桿') + '></div>';
    html += '<div class="qs-sl"><b' + attr('qs:mute', '靜音（喇叭圖示）') + '>' + (s.mute ? '🔇' : '🔊') + '</b> <input type="range" min="0" max="100" value="' + s.volume + '"' + attr('qs:volume', '音量滑桿') + '></div>';
    html += '<div class="qs-foot">' + (sim.st.device === 'laptop' ? '🔋 82%' : '🔌 桌上型電腦（插電）') + '<span' + attr('qs:settings', '所有設定（齒輪）') + '>⚙️</span></div></div>';
    return html;
  }
  const WIFI = [{ name: 'Home-WiFi', lock: true, pw: '12345678' }, { name: '咖啡店-Free', lock: false }, { name: '公司-5G', lock: true, pw: 'office2026' }, { name: '鄰居家', lock: true, pw: 'xxxx' }];
  Win11.WIFI = WIFI;
  function renderCal(sim) {
    const d = new Date();
    const first = new Date(d.getFullYear(), d.getMonth(), 1).getDay();
    const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    let cells = '日一二三四五六'.split('').map((x) => '<b>' + x + '</b>').join('');
    for (let i = 0; i < first; i++) cells += '<i></i>';
    for (let i = 1; i <= days; i++) cells += '<i class="' + (i === d.getDate() ? 'today' : '') + '">' + i + '</i>';
    return '<div class="w11-cal"><div class="qs-h">' + d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月</div><div class="cal-grid">' + cells + '</div><div class="muted">沒有通知</div></div>';
  }
  function renderProject(sim) {
    const opts = ['僅電腦螢幕', '同步顯示', '延伸', '僅第二個螢幕'];
    return '<div class="w11-qs project"><div class="qs-h">投影（⊞＋P）</div>' + opts.map((o) => '<div class="wf-row' + (sim.st.set.project === o ? ' cur' : '') + '"' + attr('project:' + o, '投影模式「' + o + '」') + '>🖥️ ' + o + '</div>').join('') + '</div>';
  }

  // ---------------------------------------------------------------- 右鍵選單
  function renderMenu(sim, m) {
    let x = m.x, y = m.y;
    const items = m.items;
    const hgt = items.length * 34 + 12;
    if (y + hgt > H - 50) y = Math.max(4, H - 50 - hgt);
    if (x + 260 > W) x = W - 264;
    let html = '<div class="w11-menu" style="left:' + x + 'px;top:' + y + 'px">';
    for (const it of items) {
      if (it === '-') { html += '<hr>'; continue; }
      html += '<div class="mi' + (it.sub ? ' has-sub' : '') + (it.dis ? ' dis' : '') + (m.open === it.t ? ' open' : '') + '"' + attr(it.t, '選單的「' + it.text + '」') + '><span class="mic">' + (it.icon || '') + '</span>' + esc(it.text) + (it.key ? '<small>' + esc(it.key) + '</small>' : '') + (it.sub ? '<small>›</small>' : '') + '</div>';
      if (it.sub && m.open === it.t) {
        html += '<div class="sub">' + it.sub.map((s) => '<div class="mi"' + attr(s.t, '選單的「' + s.text + '」') + '><span class="mic">' + (s.on ? '●' : s.icon || '') + '</span>' + esc(s.text) + '</div>').join('') + '</div>';
      }
    }
    return html + '</div>';
  }
  Win11.menuFor = function (sim, kind, p) {
    const st = sim.st;
    if (kind === 'desk' || kind === 'exblank') {
      const view = [['large', '大圖示'], ['medium', '中圖示'], ['small', '小圖示']].map(([k, n]) => ({ t: 'ctx:view:' + k, text: n, on: st.set.iconSize === k }));
      const sort = [['name', '名稱'], ['size', '大小'], ['date', '修改日期']].map(([k, n]) => ({ t: 'ctx:sort:' + k, text: n, on: st.set.sortBy === k }));
      const items = [{ t: 'ctx:view', text: '檢視', icon: '▦', sub: view }, { t: 'ctx:sort', text: '排序方式', icon: '⇅', sub: sort }, { t: 'ctx:refresh', text: '重新整理', icon: '⟳' }, '-',
        { t: 'ctx:new', text: '新增', icon: '＋', sub: [{ t: 'ctx:new:folder', text: '資料夾', icon: '📁' }, { t: 'ctx:new:txt', text: '文字文件', icon: '📄' }, { t: 'ctx:new:docx', text: '文書文件', icon: '📝' }] }];
      if (kind === 'exblank') items.push({ t: 'ctx:paste', text: '貼上', icon: '📋', key: 'Ctrl+V', dis: !st.clip });
      if (kind === 'desk') items.push('-', { t: 'ctx:display', text: '顯示設定', icon: '🖥️' }, { t: 'ctx:personalize', text: '個人化', icon: '🎨' });
      return items;
    }
    if (kind === 'recycle') return [{ t: 'ctx:open', text: '開啟', icon: '📂' }, { t: 'ctx:empty', text: '清空資源回收筒', icon: '🧹' }];
    if (kind === 'recycled') return [{ t: 'ctx:restore', text: '還原', icon: '↩️' }, { t: 'ctx:purge', text: '刪除（永久）', icon: '❌' }];
    if (kind === 'tbapp') return [{ t: 'ctx:tb:open', text: '開啟新視窗', icon: '🗔' }, st.tbPinned.includes(p) ? { t: 'ctx:tb:unpin', text: '從工作列取消釘選', icon: '📌' } : { t: 'ctx:tb:pin', text: '釘選到工作列', icon: '📌' }].concat(st.wins.some((w) => w.app === p) ? [{ t: 'ctx:tb:close', text: '關閉視窗', icon: '✕' }] : []);
    if (kind === 'startapp') return [{ t: 'ctx:st:open', text: '開啟', icon: '▶' }, st.tbPinned.includes(p) ? { t: 'ctx:tb:unpin', text: '從工作列取消釘選', icon: '📌' } : { t: 'ctx:tb:pin', text: '釘選到工作列', icon: '📌' }, { t: 'ctx:st:uninstall', text: '解除安裝', icon: '🗑️', dis: !!(Win11.apps[p] || {}).system }];
    // 檔案、資料夾
    const n = st.fs[p] || {};
    const isZip = extOf(p) === 'zip';
    const items = [{ t: 'ctx:open', text: '開啟', icon: '📂', key: 'Enter' }];
    if (isZip) items.push({ t: 'ctx:unzip', text: '解壓縮全部…', icon: '🗜️' });
    items.push('-', { t: 'ctx:cut', text: '剪下', icon: '✂️', key: 'Ctrl+X' }, { t: 'ctx:copy', text: '複製', icon: '📄', key: 'Ctrl+C' });
    if (n.type === 'dir') items.push({ t: 'ctx:paste', text: '貼上', icon: '📋', key: 'Ctrl+V', dis: !st.clip });
    items.push({ t: 'ctx:rename', text: '重新命名', icon: '✏️', key: 'F2' }, { t: 'ctx:delete', text: '刪除', icon: '🗑️', key: 'Delete' }, '-');
    if (!isZip) items.push({ t: 'ctx:zip', text: '壓縮成 ZIP 檔案', icon: '🗜️' });
    items.push({ t: 'ctx:scan', text: '使用 Microsoft Defender 掃描', icon: '🛡️' });
    if (st.usb === 'in' && !p.startsWith('USB')) items.push({ t: 'ctx:sendto', text: '傳送到', icon: '➡️', sub: [{ t: 'ctx:sendto:usb', text: 'USB 隨身碟 (E:)', icon: '💾' }, { t: 'ctx:sendto:desk', text: '桌面（建立捷徑）', icon: '🖥️' }] });
    if (/\.(jpg|png)$/i.test(p)) items.push({ t: 'ctx:wallpaper', text: '設定為桌面背景', icon: '🖼️' });
    items.push('-', { t: 'ctx:props', text: '內容', icon: 'ℹ️', key: 'Alt+Enter' });
    return items;
  };

  // ---------------------------------------------------------------- 對話框
  function renderDlg(sim, d) {
    const A = d.app ? Win11.apps[d.app] : null;
    const body = A && A.dialog ? A.dialog(d, sim) : Win11.dialogs[d.kind] ? Win11.dialogs[d.kind](d, sim) : '';
    return '<div class="w11-dlgback"><div class="w11-dlg" style="width:' + (d.w || 440) + 'px"><div class="w-title"><span class="w-tt">' + esc(d.title || '') + '</span><span class="w-btns"><b class="x"' + attr('dlg:close', '關閉對話框') + '>✕</b></span></div><div class="dlg-body">' + body + '</div></div></div>';
  }
  Win11.dialogs = {};
  Win11.dialogs.props = function (d, sim) {
    const n = sim.st.fs[d.path] || {};
    const loc = parentOf(d.path) || '使用者';
    return '<div class="props"><div class="pr-h"><span class="gl">' + Win11.iconOf(n) + '</span><b>' + esc(n.name) + '</b></div>' +
      '<table><tr><td>檔案類型：</td><td>' + esc(Win11.typeName(n)) + '</td></tr><tr><td>位置：</td><td>C:\\Users\\' + esc(sim.st.userName) + '\\' + esc(loc.replace(/\//g, '\\')) + '</td></tr>' +
      '<tr><td>大小：</td><td>' + (n.type === 'dir' ? '—' : (n.size || 1).toLocaleString() + ' KB') + '</td></tr><tr><td>修改日期：</td><td>' + esc(n.mtime || '') + '</td></tr></table>' +
      '<div class="pr-attr">屬性：<label><input type="checkbox"' + (d.ro ? ' checked' : '') + attr('props:readonly', '唯讀') + '> 唯讀</label><label><input type="checkbox"' + (d.hid ? ' checked' : '') + attr('props:hidden', '「隱藏」核取方塊') + '> 隱藏</label></div>' +
      '<div class="dlg-acts"><button class="primary"' + attr('props:ok', '確定') + '>確定</button><button' + attr('dlg:close', '取消') + '>取消</button><button' + attr('props:apply', '套用') + '>套用</button></div></div>';
  };
  Win11.dialogs.unzip = function (d, sim) {
    return '<p>選取目的地並解壓縮檔案</p><p class="muted">檔案將解壓縮到這個資料夾：</p><input class="wide" readonly value="C:\\Users\\' + esc(sim.st.userName) + '\\' + esc(d.dest.replace(/\//g, '\\')) + '"' + attr('unzip:dest', '目的地') + '>' +
      '<label><input type="checkbox" checked> 完成時顯示解壓縮的檔案</label><div class="dlg-acts"><button class="primary"' + attr('unzip:ok', '解壓縮') + '>解壓縮(E)</button><button' + attr('dlg:close', '取消') + '>取消</button></div>';
  };
  Win11.dialogs.confirm = function (d) {
    return '<p>' + esc(d.msg) + '</p><div class="dlg-acts"><button class="primary"' + attr('confirm:yes', d.yes || '是') + '>' + esc(d.yes || '是') + '</button><button' + attr('dlg:close', d.no || '否') + '>' + esc(d.no || '否') + '</button></div>';
  };
  Win11.dialogs.info = function (d) {
    return '<p>' + esc(d.msg) + '</p><div class="dlg-acts"><button class="primary"' + attr('dlg:close', '確定') + '>確定</button></div>';
  };

  // ---------------------------------------------------------------- 虛擬鍵盤
  const KB = [['esc', 'Esc'], ['f2', 'F2'], ['prtsc', 'PrtSc'], ['del', 'Delete'], ['tab', 'Tab'], ['enter', 'Enter'], ['left', '←'], ['right', '→'], ['up', '↑'], ['down', '↓'],
    ['a', 'A'], ['c', 'C'], ['d', 'D'], ['e', 'E'], ['i', 'I'], ['l', 'L'], ['p', 'P'], ['s', 'S'], ['v', 'V'], ['x', 'X'], ['z', 'Z'], ['y', 'Y'], ['space', '空白']];
  function renderKB(sim) {
    const m = sim.st.ui.kbMods || {};
    const mod = (k, n) => '<b class="mod' + (m[k] ? ' on' : '') + '"' + attr('kbm:' + k, n + ' 鍵') + '>' + n + '</b>';
    return '<div class="w11-kb"><div class="kb-h">虛擬鍵盤：先按修飾鍵（會亮起），再按字母鍵＝組合鍵。實體鍵盤的 ⊞ 鍵會被真正的 Windows 攔截，請用這裡的 ⊞。<span' + attr('kb:toggle', '關閉虛擬鍵盤') + '>✕</span></div><div class="kb-row">' +
      mod('ctrl', 'Ctrl') + mod('shift', 'Shift') + mod('alt', 'Alt') + mod('win', '⊞ Win') + KB.map(([k, n]) => '<b' + attr('kbk:' + k, n + ' 鍵') + '>' + n + '</b>').join('') + '</div></div>';
  }

  // ---------------------------------------------------------------- 下方硬體列（滑鼠、主機 USB 孔、隨身碟、鍵盤）
  function renderStrip(sim) {
    const st = sim.st, lb = st.lastBtn || '';
    const mouse = '<div class="hw-mouse' + (lb ? ' b-' + lb : '') + '"' + attr('mouse:diagram', '滑鼠') + '><div class="mb l">左鍵</div><div class="mb r">右鍵</div><div class="mw"></div><div class="mtxt">' + ({ left: '按了左鍵', right: '按了右鍵', dbl: '連按兩下左鍵', wheel: '滾輪', drag: '按住左鍵拖曳' }[lb] || '滑鼠') + '</div></div>';
    const port = '<div class="hw-port"><div class="pt-body">' + (st.device === 'laptop' ? '筆電側邊' : '主機前面板') + '<div class="pt-hole' + (st.usb !== 'out' ? ' busy' : '') + '"' + attr('usb:port', '主機的 USB 插孔') + ' data-drop="usbport">' + (st.usb !== 'out' ? '<span class="stick-in"' + attr('usb:pull', '插著的 USB 隨身碟（拔出）') + '>💾</span>' : 'USB') + '</div></div></div>';
    const stick = st.usb === 'out' ? '<div class="hw-stick"' + attr('usb:stick', 'USB 隨身碟') + ' data-drag="1">💾<small>USB 隨身碟<br>（拖到 USB 插孔）</small></div>' : '<div class="hw-stick empty"><small>' + (st.usb === 'safe' ? '✅ 可以安全拔出了：<br>按一下插孔上的隨身碟' : '隨身碟已插入') + '</small></div>';
    const kb = '<div class="hw-kbbtn' + (st.ui.kb ? ' on' : '') + '"' + attr('kb:toggle', '虛擬鍵盤') + '>⌨️<small>虛擬鍵盤<br>（含 ⊞ 鍵）</small></div>';
    const dev = '<div class="hw-dev">' + (st.device === 'laptop' ? '💻 筆記型電腦' : '🖥️ 桌上型電腦') + '<small>' + ({ desktop: '使用中', off: '電腦關機中', sleep: '睡眠中', lock: '已鎖定', login: '登入中' }[st.scene] || '') + '</small></div>';
    return mouse + dev + port + stick + kb;
  }

  // ================================================================ 輸入（真的滑鼠與鍵盤）
  function tgtOf(el, box) {
    while (el && el !== box) { if (el.dataset && el.dataset.t) return el; el = el.parentElement; }
    return null;
  }
  function bindInput(sim) {
    const box = sim.box;
    const pt = (e) => { const r = box.getBoundingClientRect(); return { x: (e.clientX - r.left) / sim.scale, y: (e.clientY - r.top) / sim.scale }; };
    let drag = null;
    box.addEventListener('mousedown', (e) => {
      if (sim.playing && !e.isTrusted) return;
      if (sim.playing) { e.preventDefault(); return; }
      updMouse(sim, e.button === 2 ? 'right' : e.button === 1 ? 'wheel' : 'left');
      if (e.target.closest && e.target.closest('.nofocus')) e.preventDefault();
      const el = tgtOf(e.target, box);
      if (e.button !== 0 || !el) return;
      const isInput = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable;
      if (isInput) return;
      const dEl = e.target.closest('[data-drag]');
      if (dEl && box.contains(dEl)) drag = { el: dEl, t: dEl.dataset.t, start: pt(e), moved: false, ctrl: e.ctrlKey };
    });
    window.addEventListener('mousemove', sim._mm = (e) => {
      if (!drag) return;
      const p = pt(e);
      if (!drag.moved && Math.hypot(p.x - drag.start.x, p.y - drag.start.y) < 6) return;
      if (!drag.moved) { drag.moved = true; updMouse(sim, 'drag'); dragStart(sim, drag); }
      dragMove(sim, drag, p);
    });
    window.addEventListener('mouseup', sim._mu = (e) => {
      if (!drag) return;
      const d = drag; drag = null;
      if (!d.moved) return;
      sim.suppressClick = Date.now();
      const p = pt(e);
      if (d.ghost) d.ghost.remove();
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const dz = under && under.closest ? under.closest('[data-drop]') : null;
      dragEnd(sim, d, p, dz && box.contains(dz) ? dz.dataset.drop : null, e.ctrlKey || d.ctrl);
    });
    box.addEventListener('click', (e) => {
      if (sim.playing && e.isTrusted) return;
      if (sim.suppressClick && Date.now() - sim.suppressClick < 250) return;
      const el = tgtOf(e.target, box);
      if (e.detail > 1) return;
      const t = el ? el.dataset.t : '';
      if (el && el.type === 'checkbox') return;
      if (el && /INPUT|SELECT/.test(el.tagName)) { if (el.tagName === 'INPUT' && el.type !== 'range') { act(sim, 'click', t, { input: true }); sim.emit({ a: 'click', t }); } return; }
      if (!t) { act(sim, 'click', '', {}); return; }
      act(sim, 'click', t, { x: pt(e).x, y: pt(e).y, ctrl: e.ctrlKey });
      clearTimeout(sim.pend);
      sim.pend = setTimeout(() => sim.emit({ a: 'click', t }), 300);
    });
    box.addEventListener('dblclick', (e) => {
      if (sim.playing) return;
      const el = tgtOf(e.target, box);
      if (!el || /INPUT|TEXTAREA/.test(el.tagName) || el.isContentEditable) return;
      clearTimeout(sim.pend);
      updMouse(sim, 'dbl');
      act(sim, 'dblclick', el.dataset.t, {});
      sim.emit({ a: 'dblclick', t: el.dataset.t });
    });
    box.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (sim.playing) return;
      const el = tgtOf(e.target, box);
      const t = el ? el.dataset.t : 'desk';
      act(sim, 'rclick', t, pt(e));
      sim.emit({ a: 'rclick', t });
    });
    box.addEventListener('wheel', () => updMouse(sim, 'wheel'), { passive: true });
    box.addEventListener('mouseover', (e) => {
      const el = tgtOf(e.target, box);
      clearTimeout(sim.hovT);
      if (el && /^win:\w+:max$/.test(el.dataset.t) && !sim.playing) sim.hovT = setTimeout(() => { if (el.isConnected && el.matches(':hover')) { act(sim, 'hover', el.dataset.t, {}); sim.emit({ a: 'hover', t: el.dataset.t }); } }, 650);
    });
    box.addEventListener('input', (e) => {
      const el = tgtOf(e.target, box);
      if (!el) return;
      act(sim, 'input', el.dataset.t, { value: el.isContentEditable ? el.innerHTML : el.value, el });
    });
    box.addEventListener('change', (e) => {
      const el = tgtOf(e.target, box);
      if (!el) return;
      const v = el.type === 'checkbox' ? el.checked : el.value;
      act(sim, 'set', el.dataset.t, { value: v });
      sim.emit({ a: 'set', t: el.dataset.t, value: v });
    });
    box.addEventListener('keydown', (e) => {
      if (sim.playing) return;
      const k = comboOf(e);
      if (!k) return;
      const inField = /INPUT|TEXTAREA/.test(e.target.tagName) || e.target.isContentEditable;
      if (inField && !/^(ctrl\+s|ctrl\+a|esc|enter|ctrl\+b|ctrl\+i|ctrl\+u|f2|ctrl\+shift\+esc|ctrl\+esc|alt\+f4)$/.test(k) && !(k === 'enter' && e.target.tagName === 'TEXTAREA')) return;
      if (k === 'enter' && (e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) return;
      if (/^(ctrl\+[acvxzysbiue]|f2|del|tab|ctrl\+esc|alt\+f4|ctrl\+shift\+esc|alt\+enter|f5|esc|enter)$/.test(k)) {
        if (!(inField && /^ctrl\+[acvxza]$/.test(k))) e.preventDefault();
      }
      if (inField && /^ctrl\+[biu]$/.test(k)) return void setTimeout(() => sim.emit({ a: 'key', t: 'key:' + k, keys: k }), 0);
      if (inField && /^ctrl\+[acvxz]$/.test(k)) return;
      key(sim, k);
    });
  }
  function comboOf(e) {
    const k = e.key;
    if (['Control', 'Shift', 'Alt', 'Meta', 'OS'].includes(k)) return '';
    const map = { Delete: 'del', Escape: 'esc', Enter: 'enter', Tab: 'tab', F2: 'f2', F5: 'f5', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', PrintScreen: 'prtsc', ' ': 'space', Backspace: 'backspace' };
    let base = map[k] || (k.length === 1 ? k.toLowerCase() : k.toLowerCase());
    if (e.code && /^Key[A-Z]$/.test(e.code)) base = e.code.slice(3).toLowerCase();
    const mods = [];
    if (e.ctrlKey) mods.push('ctrl');
    if (e.metaKey) mods.push('win');
    if (e.shiftKey && (mods.length || base.length > 1)) mods.push('shift');
    if (e.altKey) mods.push('alt');
    return mods.concat([base]).join('+');
  }
  Win11.normKeys = (k) => { const order = ['win', 'ctrl', 'shift', 'alt']; const p = String(k).toLowerCase().split('+'); const m = order.filter((x) => p.includes(x)); return m.concat(p.filter((x) => !order.includes(x))).join('+'); };
  function key(sim, k) {
    k = Win11.normKeys(k);
    const handled = act(sim, 'key', 'key:' + k, { keys: k });
    sim.emit({ a: 'key', t: 'key:' + k, keys: k, handled });
  }
  Win11.key = key;

  // ---------------------------------------------------------------- 拖曳
  function dragStart(sim, d) {
    const t = d.t;
    if (/^win:\w+:title$/.test(t)) {
      const w = sim.win(t.split(':')[1]);
      if (w) { d.win = w; if (w.state !== 'normal') { w.state = 'normal'; w.x = Math.max(0, d.start.x - w.w / 2); w.y = 0; render(sim); } d.off = { x: d.start.x - w.x, y: d.start.y - w.y }; }
      return;
    }
    if (t === 'snip:area') { d.snip = true; return; }
    const g = document.createElement('div');
    g.className = 'w11-ghost';
    g.innerHTML = d.el.querySelector('.gl') ? d.el.querySelector('.gl').outerHTML + '<small>' + esc(labelOf(sim, t).replace(/[「」]|圖示/g, '')) + '</small>' : d.el.innerHTML;
    sim.box.append(g);
    d.ghost = g;
  }
  function dragMove(sim, d, p) {
    if (d.win) {
      d.win.x = Math.round(p.x - d.off.x); d.win.y = Math.max(0, Math.round(p.y - d.off.y));
      const el = findEl(sim, 'win:' + d.win.app);
      if (el) { el.style.left = d.win.x + 'px'; el.style.top = d.win.y + 'px'; }
      sim.box.classList.toggle('snap-l', p.x < 10); sim.box.classList.toggle('snap-r', p.x > W - 10); sim.box.classList.toggle('snap-t', p.y < 6);
      return;
    }
    if (d.snip) {
      const x = Math.min(d.start.x, p.x), y = Math.min(d.start.y, p.y);
      sim.st.ui.snip.r = [x, y, Math.abs(p.x - d.start.x), Math.abs(p.y - d.start.y)];
      const r = sim.box.querySelector('.snip-rect');
      if (r) Object.assign(r.style, { left: x + 'px', top: y + 'px', width: sim.st.ui.snip.r[2] + 'px', height: sim.st.ui.snip.r[3] + 'px' }); else render(sim);
      return;
    }
    if (d.ghost) { d.ghost.style.left = p.x + 6 + 'px'; d.ghost.style.top = p.y + 6 + 'px'; }
  }
  function dragEnd(sim, d, p, drop, ctrl) {
    sim.box.classList.remove('snap-l', 'snap-r', 'snap-t');
    let to = drop;
    if (d.win) {
      const w = d.win;
      to = p.x < 10 ? 'snapL' : p.x > W - 10 ? 'snapR' : p.y < 6 ? 'max' : 'move';
      if (to !== 'move') { w.state = to; }
      act(sim, 'drag', d.t, { to });
      sim.emit({ a: 'drag', t: d.t, to });
      return;
    }
    if (d.snip) { act(sim, 'drag', 'snip:area', { to: 'done' }); sim.emit({ a: 'drag', t: 'snip:area', to: 'done' }); return; }
    act(sim, 'drag', d.t, { to, ctrl, x: p.x, y: p.y });
    sim.emit({ a: 'drag', t: d.t, to: to || '', ctrl });
  }

  // ================================================================ 動作處理（真人操作與自動示範共用）
  function act(sim, a, t, info) {
    const st = sim.st, ui = st.ui;
    let m;
    const rr = () => { render(sim); return true; };
    if (Win11._actHook && Win11._actHook(sim, a, t, info)) return true;
    // ---- 關機、開機、鎖定
    if (st.scene !== 'desktop') return actScene(sim, a, t, info);
    if (a === 'key') return actKey(sim, info.keys);
    // ---- 鍵盤（虛擬）
    if (t === 'kb:toggle') { ui.kb = !ui.kb; ui.kbMods = {}; return rr(); }
    if ((m = /^kbm:(\w+)$/.exec(t))) { ui.kbMods = ui.kbMods || {}; ui.kbMods[m[1]] = !ui.kbMods[m[1]]; return rr(); }
    if ((m = /^kbk:(\w+)$/.exec(t))) {
      const mods = Object.keys(ui.kbMods || {}).filter((k) => ui.kbMods[k]);
      ui.kbMods = {};
      setTimeout(() => key(sim, mods.concat([m[1]]).join('+')), 0);
      return rr();
    }
    // ---- USB 實體
    if (a === 'drag' && t === 'usb:stick') {
      if (info.to === 'usbport') { st.usb = 'in'; ensureUsb(sim); sim.toast('USB 隨身碟 (E:)', '已偵測到新裝置。選取要對這個裝置執行的動作。', '💾'); sim.emit({ a: 'usb', t: 'usb:in', l: '插入 USB 隨身碟' }); return rr(); }
      return rr();
    }
    if (t === 'usb:pull' && a === 'click') {
      const was = st.usb;
      st.usb = 'out';
      if (st.fs.USB) st.usbBackup = subtree(sim, 'USB').map((q) => [q, st.fs[q]]);
      removeNode(sim, 'USB');
      for (const w of st.wins) if (w.app === 'explorer' && String(w.d.path).startsWith('USB')) w.d.path = 'thispc';
      if (was === 'in') { sim.toast('隨身碟被直接拔出', '還沒有「安全地移除硬體」就拔出，檔案可能損毀！下次請先退出。', '⚠️'); sim.emit({ a: 'usb', t: 'usb:unsafe', l: '沒有先退出就拔出隨身碟' }); }
      else sim.emit({ a: 'usb', t: 'usb:out', l: '拔出 USB 隨身碟' });
      return rr();
    }
    if (t === 'tb:usb') { const o = !ui.usbMenu; closePopups(st); ui.usbMenu = o; return rr(); }
    if (t === 'usb:eject') {
      closePopups(st);
      if (st.wins.some((w) => w.app === 'explorer' && String(w.d.path).startsWith('USB'))) { sim.toast('無法退出', '有視窗正在使用隨身碟，請先關閉該視窗再退出。', '⚠️'); return rr(); }
      st.usb = 'safe'; sim.toast('可以安全地移除硬體', '現在可以從電腦上移除「USB 隨身碟 (E:)」。', '✅'); sim.emit({ a: 'usb', t: 'usb:safe', l: '安全地移除硬體' }); return rr();
    }
    // ---- 對話框
    if (ui.dlg) {
      const handled = actDlg(sim, a, t, info);
      if (handled) return rr();
    }
    // ---- 應用程式內部
    if ((m = /^win:(\w+)(?::(\w+))?$/.exec(t))) {
      const w = sim.win(m[1]);
      if (!w) return false;
      const part = m[2];
      if (a === 'click' || a === 'dblclick') {
        focusWin(sim, w.id);
        if (part !== 'max') ui.snapFor = 0;
        closePopups(st);
        if (part === 'min') { w.prev = w.state; w.state = 'min'; const top = st.wins.filter((x) => x.state !== 'min').sort((x, y) => y.z - x.z)[0]; st.focus = top ? top.id : 0; }
        else if (part === 'max') { w.state = w.state === 'normal' ? 'max' : 'normal'; ui.snapFor = 0; }
        else if (part === 'close') { const A = Win11.apps[w.app]; if (A.beforeClose && A.beforeClose(w, sim) === false) return rr(); closeWin(sim, w); }
        else if (part === 'title' && a === 'dblclick') w.state = w.state === 'normal' ? 'max' : 'normal';
        return rr();
      }
      if (a === 'hover' && part === 'max') { ui.snapFor = w.id; return rr(); }
      return false;
    }
    if ((m = /^snap:(\w+):(\w+)$/.exec(t))) { const w = sim.win(m[1]); if (w) { w.state = m[2] === 'L' ? 'snapL' : m[2] === 'R' ? 'snapR' : 'max'; ui.snapFor = 0; focusWin(sim, w.id); } return rr(); }
    for (const w of st.wins) {
      const A = Win11.apps[w.app];
      if (A.owns && A.owns(t) && A.act) {
        if (a === 'click' || a === 'rclick' || a === 'dblclick') { if (st.focus !== w.id) focusWin(sim, w.id); if (!/^ctx:/.test(t)) { ui.menu = null; ui.start = false; ui.qs = false; ui.search = false; ui.cal = false; } }
        const r = A.act(w, a, t, info, sim);
        if (r === true) return true;
        if (r !== false) return rr();
      }
    }
    // ---- 右鍵選單
    if (/^ctx:/.test(t)) return actMenu(sim, a, t, info);
    if (ui.menu && a === 'click') { ui.menu = null; render(sim); }
    // ---- 工作列
    if (t === 'tb:start') { const o = !ui.start; closePopups(st); ui.start = o; ui.searchText = ''; return rr(); }
    if (t === 'tb:search') { const o = !ui.search; closePopups(st); ui.search = o; ui.searchText = ''; return rr(); }
    if (t === 'tb:tray:net') { const o = !ui.qs; closePopups(st); ui.qs = o; return rr(); }
    if (t === 'tb:clock') { const o = !ui.cal; closePopups(st); ui.cal = o; return rr(); }
    if (t === 'tb:taskview') { closePopups(st); sim.toast('工作檢視', '這裡會顯示所有開啟的視窗與虛擬桌面。', '🗂️'); return rr(); }
    if (t === 'tb:showdesk') { closePopups(st); const anyOpen = st.wins.some((w) => w.state !== 'min'); for (const w of st.wins) { if (anyOpen) { w.prev = w.state; w.state = 'min'; } else w.state = w.prev || 'normal'; } return rr(); }
    if ((m = /^tb:app:(\w+)$/.exec(t))) {
      if (a === 'rclick') { closePopups(st); ui.menu = { x: info.x || 600, y: H - 48 - 130, items: Win11.menuFor(sim, 'tbapp', m[1]), kind: 'tbapp', p: m[1] }; return rr(); }
      closePopups(st);
      const w = sim.win(m[1]);
      if (!w) openApp(sim, m[1]);
      else if (w.state === 'min') { w.state = w.prev || 'normal'; focusWin(sim, w.id); }
      else if (st.focus === w.id) { w.prev = w.state; w.state = 'min'; st.focus = 0; }
      else focusWin(sim, w.id);
      return rr();
    }
    // ---- 開始功能表
    if (t === 'start:power') { ui.power = !ui.power; ui.userMenu = false; return rr(); }
    if (t === 'start:user') { ui.userMenu = !ui.userMenu; ui.power = false; return rr(); }
    if (t === 'start:all') { ui.startAll = true; return rr(); }
    if (t === 'start:back') { ui.startAll = false; return rr(); }
    if (t === 'start:search' && a === 'input') { ui.searchText = info.value; const el = info.el; render(sim); const e2 = findEl(sim, 'start:search'); if (e2 && el) { e2.focus(); e2.setSelectionRange(e2.value.length, e2.value.length); } return true; }
    if ((m = /^start:app:(\w+)$/.exec(t))) {
      if (a === 'rclick') { ui.menu = { x: info.x || 400, y: info.y || 300, items: Win11.menuFor(sim, 'startapp', m[1]), kind: 'startapp', p: m[1] }; return rr(); }
      closePopups(st); openApp(sim, m[1]); return rr();
    }
    if ((m = /^start:set:(\w+)$/.exec(t))) { closePopups(st); openApp(sim, 'settings', { page: m[1] }); return rr(); }
    if ((m = /^start:file:(.+)$/.exec(t))) { closePopups(st); openFile(sim, m[1]); return rr(); }
    if ((m = /^power:(\w+)$/.exec(t))) { closePopups(st); return power(sim, m[1]); }
    if (t === 'user:lock') { closePopups(st); st.scene = 'lock'; sim.emit({ a: 'scene', t: 'scene:lock', l: '鎖定' }); return rr(); }
    if (t === 'user:signout') { closePopups(st); st.wins = []; st.scene = 'lock'; sim.emit({ a: 'scene', t: 'scene:signout', l: '登出' }); return rr(); }
    if (t === 'user:settings') { closePopups(st); openApp(sim, 'settings', { page: 'accounts' }); return rr(); }
    // ---- 快速設定
    if (/^qs:|^wifi:|^project:/.test(t)) return actQS(sim, a, t, info);
    // ---- 桌面
    if (t === 'desk') {
      if (a === 'rclick') { closePopups(st); st.deskSel = []; ui.menu = { x: info.x || 500, y: info.y || 300, items: Win11.menuFor(sim, 'desk'), kind: 'desk' }; return rr(); }
      if (a === 'click') { const had = ui.start || ui.qs || ui.menu || ui.cal || ui.search || st.deskSel.length || ui.usbMenu || ui.project; closePopups(st); st.deskSel = []; if (ui.deskRename) finishDeskRename(sim); return had ? rr() : true; }
      return true;
    }
    if (t === 'desk:rename-input') {
      if (a === 'key' || a === 'input') { ui.deskRenameVal = info.value; return true; }
      return true;
    }
    if ((m = /^icon:(.+)$/.exec(t))) {
      const p = m[1];
      closePopups(st);
      if (a === 'click') { st.deskSel = info.ctrl ? st.deskSel.concat([t]) : [t]; return rr(); }
      if (a === 'dblclick') {
        st.deskSel = [t];
        if (p === 'recycle') openApp(sim, 'explorer', { path: '♻' });
        else if (p === 'thispc') openApp(sim, 'explorer', { path: 'thispc' });
        else openFile(sim, p);
        return rr();
      }
      if (a === 'rclick') {
        st.deskSel = [t];
        ui.menu = { x: info.x || 300, y: info.y || 200, items: p === 'recycle' ? Win11.menuFor(sim, 'recycle') : p === 'thispc' ? [{ t: 'ctx:open', text: '開啟', icon: '📂' }, { t: 'ctx:props', text: '內容', icon: 'ℹ️' }] : Win11.menuFor(sim, 'file', p), kind: 'desk-item', p };
        return rr();
      }
      if (a === 'drag') {
        if (info.to === '♻' && p !== 'recycle' && p !== 'thispc') { deleteNode(sim, p); return rr(); }
        if (info.to && info.to !== '桌面' && st.fs[info.to] && st.fs[info.to].type === 'dir' && info.to !== p && p !== 'recycle' && p !== 'thispc') {
          const dest = copyNode(sim, p, info.to, !info.to.startsWith('USB') && !info.ctrl);
          sim.emit({ a: 'fs', op: info.to.startsWith('USB') || info.ctrl ? 'copy' : 'move', path: dest, from: p, t: 'fs:' + dest, l: baseOf(dest) });
        }
        return rr();
      }
    }
    if (a === 'click' && !t) { if (ui.menu || ui.start || ui.qs) { closePopups(st); return rr(); } }
    return false;
  }
  Win11._act = act;

  function finishDeskRename(sim) {
    const st = sim.st, p = st.ui.deskRename;
    const el = findEl(sim, 'desk:rename-input');
    const v = (el ? el.value : st.ui.deskRenameVal || '').trim();
    st.ui.deskRename = null;
    if (p && v && v !== baseOf(p)) Win11.renameNode(sim, p, v);
  }
  Win11.renameNode = function (sim, p, v) {
    const st = sim.st;
    if (/[\\/:*?"<>|]/.test(v)) { sim.toast('名稱不能包含下列字元', '\\ / : * ? " < > |', '⚠️'); return p; }
    let name = v;
    const n = st.fs[p];
    if (n && n.type !== 'dir' && !st.set.showExt && !/\.[^.]+$/.test(v)) name = v + '.' + extOf(p);
    const dir = parentOf(p);
    const dest = (dir ? dir + '/' : '') + name;
    if (dest === p) return p;
    if (st.fs[dest]) { sim.toast('名稱重複', '這個位置已經有「' + name + '」了。', '⚠️'); return p; }
    for (const q of subtree(sim, p)) { st.fs[dest + q.slice(p.length)] = st.fs[q]; delete st.fs[q]; }
    st.fs[dest].name = name;
    sim.emit({ a: 'fs', op: 'rename', path: dest, from: p, t: 'fs:' + dest, l: name });
    return dest;
  };

  function openFile(sim, p) {
    const st = sim.st, n = st.fs[p];
    if (!n) return;
    if (n.type === 'dir') return openApp(sim, 'explorer', { path: p });
    const ext = extOf(p);
    if (ext === 'txt') return openApp(sim, 'notepad', { file: p });
    if (ext === 'docx') return openApp(sim, 'writer', { file: p });
    if (ext === 'jpg' || ext === 'png') return openApp(sim, 'photos', { file: p });
    if (ext === 'zip') return openApp(sim, 'explorer', { path: p });
    if (ext === 'exe') {
      if (n.threat) { sim.toast('Windows 已保護您的電腦', 'Microsoft Defender SmartScreen 已防止無法辨識的應用程式啟動。', '🛡️'); return; }
      st.ui.dlg = { kind: 'info', title: '安裝程式', msg: '「' + n.name + '」想要變更您的裝置。這是虛擬練習環境，不會真的安裝。' };
      return;
    }
    if (ext === 'lnk' && n.target) return openFile(sim, n.target);
    st.ui.dlg = { kind: 'info', title: n.name, msg: '這是練習用的範例檔案（' + Win11.typeName(n) + '），在虛擬環境裡只能看到名稱。' };
  }
  Win11.openFile = openFile;

  // ---------------------------------------------------------------- 電源
  function power(sim, what) {
    const st = sim.st;
    const dirty = st.wins.find((w) => (Win11.apps[w.app] || {}).dirty && Win11.apps[w.app].dirty(w));
    if (dirty && what !== 'sleep') {
      st.ui.dlg = { kind: 'confirm', title: '有尚未儲存的檔案', msg: '「' + Win11.apps[dirty.app].name + '」還有沒儲存的內容，關機會遺失。仍然要' + (what === 'shutdown' ? '關機' : '重新啟動') + '嗎？', yes: '仍要' + (what === 'shutdown' ? '關機' : '重新啟動'), no: '取消', then: 'power:' + what + ':force' };
      sim.emit({ a: 'warn', t: 'warn:unsaved', l: '有檔案沒有儲存' });
      return (render(sim), true);
    }
    doPower(sim, what);
    return true;
  }
  function doPower(sim, what) {
    const st = sim.st;
    st.wins = []; closePopups(st);
    if (what === 'sleep') { st.scene = 'sleep'; render(sim); sim.emit({ a: 'scene', t: 'scene:sleep', l: '睡眠' }); return; }
    st.scene = 'shutting'; st.bootMsg = what === 'restart' ? '正在重新啟動' : '正在關機';
    render(sim);
    sim.later(() => {
      if (what === 'restart') { st.scene = 'restarting'; render(sim); sim.later(() => { st.scene = 'lock'; render(sim); sim.emit({ a: 'scene', t: 'scene:restarted', l: '重新啟動完成' }); }, 2200); }
      else { st.scene = 'off'; st.lid = true; render(sim); sim.emit({ a: 'scene', t: 'scene:off', l: '關機完成' }); }
    }, 1800);
  }
  Win11.doPower = doPower;

  function actScene(sim, a, t, info) {
    const st = sim.st;
    const rr = () => { render(sim); return true; };
    if (a === 'key') {
      if (st.scene === 'sleep') { st.scene = 'lock'; sim.emit({ a: 'scene', t: 'scene:wake', l: '喚醒' }); return rr(); }
      if (st.scene === 'lock') { st.scene = 'login'; st.ui.pinVal = ''; st.ui.pinErr = false; return rr(); }
      if (st.scene === 'login' && info.keys === 'enter') return tryPin(sim);
      return false;
    }
    if (st.scene === 'off') {
      if (t === 'hw:lid') { if (a !== 'click' && a !== 'dblclick') return false; st.lid = true; return rr(); }
      if (t === 'hw:power' || t === 'hw:laptop-power') {
        if (a !== 'click') return false;
        st.scene = 'booting'; render(sim);
        sim.emit({ a: 'scene', t: 'scene:booting', l: '開機中' });
        sim.later(() => { st.scene = 'lock'; render(sim); sim.emit({ a: 'scene', t: 'scene:lock', l: '鎖定畫面' }); }, 2600);
        return true;
      }
      if (t === 'hw:monitor-power') { sim.say('螢幕亮了一下：「無訊號」。螢幕的電源只管螢幕，電腦主機還沒開喔。', 3500); return true; }
      return false;
    }
    if (st.scene === 'sleep' && (a === 'click' || t === 'wake')) { st.scene = 'lock'; sim.emit({ a: 'scene', t: 'scene:wake', l: '喚醒' }); return rr(); }
    if (st.scene === 'lock' && t === 'lock' && (a === 'click' || a === 'drag')) { st.scene = 'login'; st.ui.pinVal = ''; st.ui.pinErr = false; return rr(); }
    if (st.scene === 'login') {
      if (t === 'pin' && a === 'input') { st.ui.pinVal = info.value; st.ui.pinErr = false; const v = String(info.value || ''); if (v === st.pin) return tryPin(sim); return true; }
      if (t === 'pin:ok') return tryPin(sim);
    }
    return false;
  }
  function tryPin(sim) {
    const st = sim.st;
    if (String(st.ui.pinVal || '') !== st.pin) { st.ui.pinErr = true; render(sim); sim.emit({ a: 'pinfail', t: 'pin', l: 'PIN 輸入錯誤' }); return true; }
    st.scene = 'welcome'; render(sim);
    sim.later(() => { st.scene = 'desktop'; st.ui.pinVal = ''; render(sim); sim.emit({ a: 'scene', t: 'scene:desktop', l: '進入桌面' }); }, 1400);
    return true;
  }

  // ---------------------------------------------------------------- 快速設定
  function actQS(sim, a, t, info) {
    const st = sim.st, s = st.set, ui = st.ui;
    let m;
    const rr = () => { render(sim); return true; };
    const emitSet = (k) => sim.emit({ a: 'setting', t: 'setting:' + k, key: k, value: s[k] });
    if (t === 'qs:wifi') { s.wifi = !s.wifi; if (!s.wifi) ui.wifiList = false; emitSet('wifi'); return rr(); }
    if (t === 'qs:wifi-more') { ui.wifiList = !ui.wifiList; if (!s.wifi) s.wifi = true; return rr(); }
    if (t === 'qs:bt') { s.bt = !s.bt; emitSet('bt'); return rr(); }
    if (t === 'qs:bt-more') { closePopups(st); openApp(sim, 'settings', { page: 'bluetooth' }); return rr(); }
    if (t === 'qs:airplane') { s.airplane = !s.airplane; if (s.airplane) { s.wifi = false; s.bt = false; } else s.wifi = true; emitSet('airplane'); return rr(); }
    if (t === 'qs:night') { s.night = !s.night; emitSet('night'); return rr(); }
    if (t === 'qs:mute') { s.mute = !s.mute; emitSet('mute'); return rr(); }
    if (t === 'qs:settings') { closePopups(st); openApp(sim, 'settings', {}); return rr(); }
    if (t === 'qs:project') { closePopups(st); ui.project = true; return rr(); }
    if (t === 'qs:access') { closePopups(st); openApp(sim, 'settings', { page: 'access' }); return rr(); }
    if (t === 'qs:brightness' && (a === 'set' || a === 'input')) { s.brightness = Number(info.value); if (a === 'set') { emitSet('brightness'); return rr(); } sim.screen.style.filter = 'brightness(' + (0.45 + s.brightness / 180) + ')'; return true; }
    if (t === 'qs:volume' && (a === 'set' || a === 'input')) { s.volume = Number(info.value); if (s.volume > 0) s.mute = false; if (a === 'set') { emitSet('volume'); return rr(); } return true; }
    if ((m = /^wifi:(.+)$/.exec(t))) {
      const k = m[1];
      if (k === 'pw') { if (a === 'input') { ui.wifiPw = info.value; ui.wifiErr = false; } return true; }
      if (k === 'connect') {
        const n = WIFI.find((x) => x.name === ui.wifiPick);
        if (n && n.lock) { ui.wifiStep = 'pw'; return rr(); }
        s.wifiNet = ui.wifiPick; s.wifi = true; ui.wifiPick = null; emitSet('wifiNet'); return rr();
      }
      if (k === 'next') {
        const n = WIFI.find((x) => x.name === ui.wifiPick);
        if (n && ui.wifiPw === n.pw) { s.wifiNet = n.name; s.wifi = true; s.airplane = false; ui.wifiPick = null; ui.wifiStep = null; ui.wifiPw = ''; emitSet('wifiNet'); }
        else { ui.wifiErr = true; sim.emit({ a: 'wifiFail', t: 'wifi:pw', l: 'Wi-Fi 密碼錯誤' }); }
        return rr();
      }
      ui.wifiPick = k; ui.wifiStep = null; ui.wifiPw = ''; ui.wifiErr = false; return rr();
    }
    if ((m = /^project:(.+)$/.exec(t))) { s.project = m[1]; ui.project = false; emitSet('project'); return rr(); }
    return false;
  }

  // ---------------------------------------------------------------- 右鍵選單動作
  function actMenu(sim, a, t, info) {
    const st = sim.st, ui = st.ui, M = ui.menu;
    const rr = () => { render(sim); return true; };
    if (!M) return false;
    const item = findItem(M.items, t);
    if (item && item.sub) { M.open = M.open === t ? null : t; return rr(); }
    if (item && item.dis) return true;
    ui.menu = null;
    let m;
    const p = M.p;
    if ((m = /^ctx:view:(\w+)$/.exec(t))) { st.set.iconSize = m[1]; sim.emit({ a: 'setting', t: 'setting:iconSize', key: 'iconSize', value: m[1] }); return rr(); }
    if ((m = /^ctx:sort:(\w+)$/.exec(t))) { st.set.sortBy = m[1]; return rr(); }
    if (t === 'ctx:refresh') return rr();
    if (t === 'ctx:display') { openApp(sim, 'settings', { page: 'display' }); return rr(); }
    if (t === 'ctx:personalize') { openApp(sim, 'settings', { page: 'background' }); return rr(); }
    if (M.kind === 'desk' && (m = /^ctx:new:(\w+)$/.exec(t))) {
      const name = m[1] === 'folder' ? uniqueName(sim, '桌面', '新增資料夾') : uniqueName(sim, '桌面', m[1] === 'txt' ? '新文字文件.txt' : '新文書文件.docx');
      const path = '桌面/' + name;
      if (m[1] === 'folder') mkdir(sim, path); else writeFile(sim, path, '');
      sim.emit({ a: 'fs', op: 'create', path, t: 'fs:' + path, l: name });
      ui.deskRename = path; st.deskSel = ['icon:' + path];
      render(sim);
      const el = findEl(sim, 'desk:rename-input');
      if (el) { el.focus(); el.select(); }
      return true;
    }
    if (M.kind === 'tbapp' || M.kind === 'startapp') {
      if (t === 'ctx:tb:pin') { if (!st.tbPinned.includes(p)) st.tbPinned.push(p); sim.emit({ a: 'pin', t: 'pin:' + p, l: '釘選到工作列' }); return rr(); }
      if (t === 'ctx:tb:unpin') { st.tbPinned = st.tbPinned.filter((x) => x !== p); sim.emit({ a: 'unpin', t: 'unpin:' + p, l: '從工作列取消釘選' }); return rr(); }
      if (t === 'ctx:tb:open' || t === 'ctx:st:open') { closePopups(st); openApp(sim, p); return rr(); }
      if (t === 'ctx:tb:close') { for (const w of st.wins.filter((x) => x.app === p)) closeWin(sim, w); return rr(); }
      if (t === 'ctx:st:uninstall') { ui.dlg = { kind: 'confirm', title: '解除安裝', msg: '這個應用程式和其相關資訊將會解除安裝。', yes: '解除安裝', no: '取消', then: 'uninstall:' + p }; return rr(); }
    }
    if (['desk-item', 'ex-item', 'ex-blank', 'bin-item'].includes(M.kind)) return Win11.fileMenu(sim, t, p, M) !== false ? rr() : false;
    if (M.kind === 'recycle-icon' || (M.kind === 'desk-item' && p === 'recycle')) return rr();
    return rr();
  }
  function findItem(items, t) {
    for (const it of items) { if (it === '-') continue; if (it.t === t) return it; if (it.sub) { const s = it.sub.find((x) => x.t === t); if (s) return s; } }
    return null;
  }

  /** 檔案右鍵選單（桌面與檔案總管共用） */
  Win11.fileMenu = function (sim, t, p, M) {
    const st = sim.st, ui = st.ui;
    if (p === 'recycle') {
      if (t === 'ctx:open') openApp(sim, 'explorer', { path: '♻' });
      if (t === 'ctx:empty') emptyRecycle(sim);
      return true;
    }
    if (p === 'thispc') { if (t === 'ctx:open') openApp(sim, 'explorer', { path: 'thispc' }); return true; }
    if (!st.fs[p]) return true;
    if (t === 'ctx:open') { openFile(sim, p); return true; }
    if (t === 'ctx:cut' || t === 'ctx:copy') { setClip(sim, t === 'ctx:cut' ? 'cut' : 'copy', [p]); return true; }
    if (t === 'ctx:paste') { paste(sim, p); return true; }
    if (t === 'ctx:delete') { deleteNode(sim, p); return true; }
    if (t === 'ctx:rename') {
      if (M.kind === 'desk-item') { ui.deskRename = p; render(sim); const el = findEl(sim, 'desk:rename-input'); if (el) { el.focus(); el.select(); } return true; }
      const w = sim.win('explorer'); if (w) { w.d.rename = p; render(sim); const el = findEl(sim, 'ex:rename-input'); if (el) { el.focus(); el.select(); } }
      return true;
    }
    if (t === 'ctx:zip') { zip(sim, [p]); return true; }
    if (t === 'ctx:unzip') { const dir = parentOf(p); ui.dlg = { kind: 'unzip', title: '解壓縮壓縮的 (zipped) 資料夾', path: p, dest: (dir ? dir + '/' : '') + baseOf(p).replace(/\.zip$/i, '') }; return true; }
    if (t === 'ctx:scan') { Win11.scanItem(sim, p); return true; }
    if (t === 'ctx:sendto:usb') { const dest = copyNode(sim, p, 'USB', false); sim.emit({ a: 'fs', op: 'copy', path: dest, from: p, t: 'fs:' + dest, l: baseOf(dest) }); sim.toast('已複製到 USB 隨身碟 (E:)', baseOf(p), '💾'); return true; }
    if (t === 'ctx:sendto:desk') { const name = uniqueName(sim, '桌面', baseOf(p).replace(/\.[^.]+$/, '') + ' - 捷徑.lnk'); writeFile(sim, '桌面/' + name, '', { target: p }); sim.emit({ a: 'fs', op: 'shortcut', path: '桌面/' + name }); return true; }
    if (t === 'ctx:wallpaper') { const n = st.fs[p]; st.set.wallpaper = WALL[n.text] ? n.text : 'lake'; sim.emit({ a: 'setting', t: 'setting:wallpaper', key: 'wallpaper', value: st.set.wallpaper, from: p }); return true; }
    if (t === 'ctx:props') { const n = st.fs[p]; ui.dlg = { kind: 'props', title: n.name + ' 內容', path: p, hid: !!n.hidden, ro: !!n.ro }; return true; }
    return false;
  };
  function setClip(sim, op, paths) {
    sim.st.clip = { op, paths: paths.slice() };
    sim.emit({ a: 'clip', t: 'clip:' + op, l: op === 'cut' ? '剪下' : '複製', op, paths });
  }
  Win11.setClip = setClip;
  function paste(sim, dir) {
    const st = sim.st, c = st.clip;
    if (!c) return false;
    const done = [];
    for (const p of c.paths) {
      if (!st.fs[p]) continue;
      if (c.op === 'cut' && parentOf(p) === dir) continue;
      if (dir === p || dir.startsWith(p + '/')) { sim.toast('無法貼上', '不能把資料夾貼到它自己裡面。', '⚠️'); continue; }
      const dest = copyNode(sim, p, dir, c.op === 'cut');
      done.push(dest);
      sim.emit({ a: 'fs', op: c.op === 'cut' ? 'move' : 'copy', path: dest, from: p, t: 'fs:' + dest, l: baseOf(dest) });
    }
    if (c.op === 'cut') st.clip = null;
    return done;
  }
  Win11.paste = paste;
  function zip(sim, paths) {
    const st = sim.st;
    const dir = parentOf(paths[0]);
    const name = uniqueName(sim, dir, baseOf(paths[0]).replace(/\.[^.]+$/, '') + '.zip');
    const items = [];
    for (const p of paths) for (const q of subtree(sim, p)) if (st.fs[q].type !== 'dir') items.push(q.slice(parentOf(p).length ? parentOf(p).length + 1 : 0));
    const dest = (dir ? dir + '/' : '') + name;
    writeFile(sim, dest, '', { zip: items.length ? items : [baseOf(paths[0])] });
    sim.emit({ a: 'fs', op: 'zip', path: dest, t: 'fs:' + dest, l: name });
    return dest;
  }
  Win11.zip = zip;
  function unzip(sim, p, dest) {
    const st = sim.st, n = st.fs[p];
    if (!n) return;
    mkdir(sim, dest);
    for (const f of n.zip || []) {
      const ext = extOf(f);
      writeFile(sim, dest + '/' + f, ext === 'txt' ? '（從壓縮檔解出來的文字檔）' : ext === 'jpg' ? 'ocean' : '');
    }
    sim.emit({ a: 'fs', op: 'unzip', path: dest, from: p, t: 'fs:' + dest, l: baseOf(dest) });
    openApp(sim, 'explorer', { path: dest });
  }
  function emptyRecycle(sim) {
    const st = sim.st;
    if (!st.recycle.length) { sim.toast('資源回收筒是空的', '', '🗑️'); return; }
    st.ui.dlg = { kind: 'confirm', title: '刪除多個項目', msg: '確定要永久刪除這 ' + st.recycle.length + ' 個項目嗎？永久刪除後就無法還原了。', yes: '是', no: '否', then: 'recycle:empty' };
  }
  Win11.emptyRecycle = emptyRecycle;
  Win11.restore = function (sim, idx) {
    const st = sim.st, r = st.recycle[idx];
    if (!r) return;
    for (const [q, n] of r.items) { if (parentOf(q)) mkdir(sim, parentOf(q)); st.fs[q] = n; }
    st.recycle.splice(idx, 1);
    sim.emit({ a: 'fs', op: 'restore', path: r.from, t: 'fs:' + r.from, l: r.name });
  };

  function actDlg(sim, a, t, info) {
    const st = sim.st, d = st.ui.dlg;
    if (a !== 'click' && a !== 'set' && a !== 'input') return false;
    if (t === 'dlg:close') { st.ui.dlg = null; return true; }
    if (t === 'props:hidden' && a === 'set') { d.hid = !!info.value; return true; }
    if (t === 'props:readonly' && a === 'set') { d.ro = !!info.value; return true; }
    if (t === 'props:hidden' || t === 'props:readonly') return true;
    if (t === 'props:ok' || t === 'props:apply') {
      const n = st.fs[d.path];
      if (n) {
        const changed = !!n.hidden !== !!d.hid;
        n.hidden = !!d.hid; n.ro = !!d.ro;
        for (const q of subtree(sim, d.path)) if (q !== d.path && d.hid) st.fs[q].hidden = st.fs[q].hidden || false;
        if (changed) sim.emit({ a: 'fs', op: d.hid ? 'hide' : 'unhide', path: d.path, t: 'fs:' + d.path, l: n.name });
      }
      if (t === 'props:ok') st.ui.dlg = null;
      return true;
    }
    if (t === 'unzip:ok') { st.ui.dlg = null; unzip(sim, d.path, d.dest); return true; }
    if (t === 'confirm:yes') {
      st.ui.dlg = null;
      const then = d.then || '';
      let m;
      if (then === 'recycle:empty') { const n = st.recycle.length; st.recycle = []; sim.emit({ a: 'fs', op: 'empty', t: 'fs:recycle', l: '清空資源回收筒', n }); return true; }
      if ((m = /^power:(\w+):force$/.exec(then))) { doPower(sim, m[1]); return true; }
      if ((m = /^uninstall:(\w+)$/.exec(then))) { Win11.uninstall(sim, m[1]); return true; }
      if (d.onYes && Win11.confirmers[d.onYes]) Win11.confirmers[d.onYes](sim, d);
      return true;
    }
    if (d.app && Win11.apps[d.app] && Win11.apps[d.app].dlgAct) return Win11.apps[d.app].dlgAct(d, a, t, info, sim) !== false;
    return false;
  }
  Win11.confirmers = {};
  Win11.uninstall = function (sim, app) {
    const st = sim.st;
    st.apps = st.apps.filter((x) => x !== app);
    st.tbPinned = st.tbPinned.filter((x) => x !== app);
    for (const w of st.wins.filter((x) => x.app === app)) closeWin(sim, w);
    sim.emit({ a: 'app', op: 'uninstall', t: 'uninstall:' + app, l: (Win11.apps[app] || {}).name, app });
  };

  // ---------------------------------------------------------------- 鍵盤快速鍵
  function actKey(sim, k) {
    const st = sim.st, ui = st.ui;
    const rr = () => { render(sim); return true; };
    if (k === 'esc') { if (ui.snip) { ui.snip = null; return rr(); } if (ui.dlg) { ui.dlg = null; return rr(); } closePopups(st); return rr(); }
    if (k === 'enter' && (ui.start || ui.search) && (ui.searchText || '').trim()) { const hit = searchHits(sim, ui.searchText)[0]; if (hit) { act(sim, 'click', hit[0], {}); sim.emit({ a: 'click', t: hit[0] }); } return true; }
    if (k === 'win' || k === 'ctrl+esc') { const o = !ui.start; closePopups(st); ui.start = o; return rr(); }
    if (k === 'win+e') { closePopups(st); openApp(sim, 'explorer', { path: 'home' }); return rr(); }
    if (k === 'win+d') { closePopups(st); const anyOpen = st.wins.some((w) => w.state !== 'min'); for (const w of st.wins) { if (anyOpen) { w.prev = w.state; w.state = 'min'; } else w.state = w.prev || 'normal'; } return rr(); }
    if (k === 'win+l') { closePopups(st); st.scene = 'lock'; sim.emit({ a: 'scene', t: 'scene:lock', l: '鎖定' }); return rr(); }
    if (k === 'win+i') { closePopups(st); openApp(sim, 'settings', {}); return rr(); }
    if (k === 'win+a') { const o = !ui.qs; closePopups(st); ui.qs = o; return rr(); }
    if (k === 'win+s') { closePopups(st); ui.search = true; return rr(); }
    if (k === 'win+p') { closePopups(st); ui.project = true; return rr(); }
    if (k === 'win+shift+s' || k === 'prtsc') { closePopups(st); ui.snip = { r: null }; return rr(); }
    if (k === 'ctrl+shift+esc') { closePopups(st); openApp(sim, 'taskmgr'); return rr(); }
    if (k === 'win+left' || k === 'win+right' || k === 'win+up' || k === 'win+down') {
      const w = sim.focused();
      if (!w) return false;
      if (k === 'win+left') w.state = 'snapL'; else if (k === 'win+right') w.state = 'snapR'; else if (k === 'win+up') w.state = 'max'; else { w.prev = 'normal'; w.state = w.state === 'max' || w.state.startsWith('snap') ? 'normal' : 'min'; }
      return rr();
    }
    if (k === 'alt+f4') {
      const w = sim.focused();
      if (w) { const A = Win11.apps[w.app]; if (A.beforeClose && A.beforeClose(w, sim) === false) return rr(); closeWin(sim, w); return rr(); }
      closePopups(st); ui.power = false; ui.dlg = { kind: 'shutdown', title: '關閉 Windows' }; return rr();
    }
    if (ui.deskRename && (k === 'enter' || k === 'esc')) { if (k === 'enter') finishDeskRename(sim); else ui.deskRename = null; return rr(); }
    // 交給目前的視窗
    const w = sim.focused();
    if (w) { const A = Win11.apps[w.app]; if (A.key && A.key(w, k, sim) !== false) return rr(); }
    // 桌面上選取的圖示
    const selT = st.deskSel[0];
    if (selT && /^icon:/.test(selT)) {
      const p = selT.slice(5);
      if (p !== 'recycle' && p !== 'thispc' && st.fs[p]) {
        if (k === 'del') { deleteNode(sim, p); st.deskSel = []; return rr(); }
        if (k === 'ctrl+c' || k === 'ctrl+x') { setClip(sim, k === 'ctrl+c' ? 'copy' : 'cut', [p]); return rr(); }
        if (k === 'f2') { ui.deskRename = p; render(sim); const el = findEl(sim, 'desk:rename-input'); if (el) { el.focus(); el.select(); } return true; }
        if (k === 'enter') { openFile(sim, p); return rr(); }
        if (k === 'alt+enter') { Win11.fileMenu(sim, 'ctx:props', p, { kind: 'desk-item' }); return rr(); }
      }
      if (k === 'enter' && p === 'recycle') { openApp(sim, 'explorer', { path: '♻' }); return rr(); }
    }
    if (k === 'ctrl+v') { const d = paste(sim, '桌面'); return d ? rr() : false; }
    return false;
  }
  Win11.dialogs.shutdown = function () {
    return '<p>您想要電腦執行什麼動作？</p><div class="dlg-acts left"><button' + attr('power:shutdown', '關機') + '>⏻ 關機</button><button' + attr('power:restart', '重新啟動') + '>🔄 重新啟動</button><button' + attr('power:sleep', '睡眠') + '>🌙 睡眠</button><button' + attr('dlg:close', '取消') + '>取消</button></div>';
  };

  // ================================================================ 自動示範：假游標依步驟操作
  /** 步驟 { do: click|dblclick|rclick|drag|key|type|set|hover|wait, t, to, keys, text, value, say } */
  Win11.play = async function (sim, steps, o) {
    o = o || {};
    sim.playing = true;
    sim.box.classList.add('playing');
    const speed = o.speed || 1;
    const wait = (ms) => new Promise((r) => setTimeout(r, sim.fast ? Math.min(ms, 30) : ms / speed));
    let ok = true;
    try {
      for (let i = 0; i < steps.length; i++) {
        if (sim.dead || (o.stopped && o.stopped())) { ok = false; break; }
        const s = steps[i];
        if (o.onStep) await o.onStep(i, s);
        if (sim.dead || (o.stopped && o.stopped())) { ok = false; break; }
        if (s.say && !o.quiet) sim.say(s.say);
        const r = await playStep(sim, s, wait);
        if (!r) { ok = false; if (o.onFail) o.onFail(i, s); break; }
        await wait(s.pause || (o.gap || 900));
      }
    } finally {
      sim.playing = false;
      sim.box.classList.remove('playing');
      sim.cursor.classList.remove('on');
      if (!o.keepSay) sim.say('');
    }
    return ok;
  };
  async function waitFor(sim, t, wait, ms) {
    for (let k = 0; k < (ms || 4000) / 100; k++) { const el = findEl(sim, t); if (el && el.offsetParent !== null) return el; await wait(100); }
    return null;
  }
  function centerOf(sim, el) {
    const r = el.getBoundingClientRect(), b = sim.box.getBoundingClientRect();
    return { x: (r.left + r.width / 2 - b.left) / sim.scale, y: (r.top + Math.min(r.height / 2, 20) - b.top) / sim.scale };
  }
  async function moveTo(sim, p, wait) {
    const c = sim.cursor;
    c.classList.add('on');
    c.style.transition = sim.fast ? 'none' : 'left .55s ease, top .55s ease';
    c.style.left = p.x + 'px'; c.style.top = p.y + 'px';
    sim.cursorPos = p;
    await wait(sim.fast ? 0 : 600);
  }
  function ripple(sim, p, kind) {
    const r = document.createElement('div');
    r.className = 'w11-ripple ' + kind;
    r.style.left = p.x + 'px'; r.style.top = p.y + 'px';
    sim.box.append(r);
    setTimeout(() => r.remove(), 700);
    updMouse(sim, kind);
  }
  async function playStep(sim, s, wait) {
    const a = s.do;
    if (a === 'wait') { if (s.check) { for (let k = 0; k < 120; k++) { if (check(sim, s.check)) return true; await wait(100); } return false; } await wait(s.ms || 1000); return true; }
    if (a === 'key') {
      const k = Win11.normKeys(s.keys);
      sim.say((s.say ? s.say + '　' : '') + '⌨ ' + keyLabel(k));
      await wait(500);
      act(sim, 'key', 'key:' + k, { keys: k });
      sim.emit({ a: 'key', t: 'key:' + k, keys: k });
      return true;
    }
    const el = await waitFor(sim, s.t, wait);
    if (!el) return false;
    const p = centerOf(sim, el);
    await moveTo(sim, p, wait);
    if (a === 'hover') { act(sim, 'hover', s.t, {}); return true; }
    if (a === 'click' || a === 'dblclick' || a === 'rclick') {
      ripple(sim, p, a === 'rclick' ? 'right' : a === 'dblclick' ? 'dbl' : 'left');
      if (a === 'dblclick') { act(sim, 'click', s.t, { x: p.x, y: p.y }); await wait(120); act(sim, 'dblclick', s.t, {}); }
      else act(sim, a, s.t, { x: p.x, y: p.y, ctrl: !!s.ctrl });
      sim.emit({ a, t: s.t });
      return true;
    }
    if (a === 'type') {
      ripple(sim, p, 'left');
      if (el.isContentEditable) {
        el.focus();
        for (const ch of String(s.text)) { document.execCommand('insertText', false, ch); act(sim, 'input', s.t, { value: el.innerHTML, el }); await wait(sim.fast ? 0 : 60); }
      } else {
        el.focus();
        let v = s.append === false ? '' : el.value || '';
        for (const ch of String(s.text)) {
          v += ch; el.value = v;
          act(sim, 'input', s.t, { value: v, el });
          const e2 = findEl(sim, s.t); if (e2 && e2 !== el && e2.value !== v) e2.value = v;
          await wait(sim.fast ? 0 : 70);
          if (sim.st.scene !== 'login' && s.t === 'pin') break;
        }
      }
      sim.emit({ a: 'type', t: s.t, text: s.text });
      return true;
    }
    if (a === 'select') {          // 在文書處理選取一段文字
      ripple(sim, p, 'drag');
      const ok = selectText(el, s.text);
      act(sim, 'select', s.t, { text: s.text });
      sim.emit({ a: 'select', t: s.t, text: s.text });
      return ok;
    }
    if (a === 'set') {
      ripple(sim, p, 'left');
      if (el.type === 'checkbox') el.checked = !!s.value; else el.value = s.value;
      act(sim, 'set', s.t, { value: s.value });
      sim.emit({ a: 'set', t: s.t, value: s.value });
      return true;
    }
    if (a === 'drag') {
      ripple(sim, p, 'drag');
      let to = s.to, dest = null;
      if (s.toT) { const d2 = await waitFor(sim, s.toT, wait); if (d2) { dest = centerOf(sim, d2); to = to || (d2.dataset.drop || d2.closest('[data-drop]') && d2.closest('[data-drop]').dataset.drop); } }
      if (!dest) dest = s.toXY ? { x: s.toXY[0], y: s.toXY[1] } : { x: p.x + 200, y: p.y };
      const g = document.createElement('div'); g.className = 'w11-ghost'; g.innerHTML = el.querySelector('.gl') ? el.querySelector('.gl').outerHTML : '⬚';
      g.style.left = p.x + 'px'; g.style.top = p.y + 'px'; g.style.transition = 'left .8s ease, top .8s ease';
      sim.box.append(g);
      await wait(30);
      g.style.left = dest.x + 6 + 'px'; g.style.top = dest.y + 6 + 'px';
      await moveTo(sim, dest, wait);
      await wait(sim.fast ? 0 : 300);
      g.remove();
      if (/^win:\w+:title$/.test(s.t)) { const w = sim.win(s.t.split(':')[1]); if (w) { if (['snapL', 'snapR', 'max'].includes(to)) w.state = to; else { w.x = Math.round(dest.x - 100); w.y = Math.round(Math.max(0, dest.y - 15)); } } }
      if (s.t === 'snip:area') { sim.st.ui.snip.r = [Math.min(p.x, dest.x), Math.min(p.y, dest.y), Math.abs(dest.x - p.x) || 300, Math.abs(dest.y - p.y) || 200]; to = 'done'; }
      act(sim, 'drag', s.t, { to, ctrl: s.ctrl, x: dest.x, y: dest.y });
      sim.emit({ a: 'drag', t: s.t, to: to || '', ctrl: !!s.ctrl });
      render(sim);
      return true;
    }
    return false;
  }
  function selectText(root, text) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const i = n.data.indexOf(text);
      if (i >= 0) {
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + text.length);
        const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
        root.focus();
        sel.removeAllRanges(); sel.addRange(r);
        return true;
      }
    }
    return false;
  }

  /** 檢查一道題目能不能自動完成（AI 出題、課程檢查用）：在看不見的地方跑一遍 */
  Win11.verify = async function (ex) {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-3000px;top:0;width:1280px;opacity:0;pointer-events:none';
    document.body.append(host);
    const sim = Win11.create(host, { device: (ex.setup || {}).device, mute: true });
    sim.fast = true;
    sim.setup(ex.setup || {});
    const T = global.Win11Task;
    let done = false, prob = '';
    const run = T.start(sim, ex, { quiet: true, onDone: () => { done = true; } });
    const ok = await Win11.play(sim, T.solution(ex), { quiet: true, gap: 40, onFail: (i, s) => { prob = '第 ' + (i + 1) + ' 步找不到「' + (s.t || s.keys) + '」'; } });
    for (let k = 0; k < 40 && !done; k++) await new Promise((r) => setTimeout(r, 50));
    if (!done && !prob) prob = '做完所有步驟後，題目仍未完成（停在第 ' + (run.cur + 1) + ' 步：' + ((ex.steps[run.cur] || {}).say || '') + '）';
    run.stop();
    sim.destroy(); host.remove();
    return { ok: ok && done, problem: prob };
  };

  global.Win11 = Win11;
})(window);
