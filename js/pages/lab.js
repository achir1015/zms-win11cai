/* 虛擬練習場：一台可以自由操作的虛擬 Windows 11（不計分、不算進度）。
 * 可以選情境（關機的桌機、筆電、插著隨身碟、有可疑檔案、程式當掉…），右邊即時顯示「您剛剛做了什麼」，幫助分辨左鍵、右鍵、連按兩下。
 * 虛擬電腦的狀態存在這台裝置，下次打開還在。 */
(function (global) {
  'use strict';
  const { h } = global.UI;
  const X = global.Win11;
  const KEY = 'w11.lab';

  const SCENES = [
    ['🖥️ 一般桌面', '已經登入的桌上型電腦，可以自由操作', {}],
    ['⏻ 桌機（關機中）', '從按主機電源鍵開機開始練習（PIN 1234）', { scene: 'off', device: 'pc', pin: '1234' }],
    ['💻 筆電（闔著）', '打開上蓋、按電源鍵開機（PIN 1234）', { scene: 'off', device: 'laptop', pin: '1234' }],
    ['💾 插著隨身碟', '隨身碟裡有作業檔案，練習複製與安全移除', { usb: 'in', files: { 'USB/作業/報告.docx': '', 'USB/照片/畢旅.jpg': 'lake' } }],
    ['🦠 有可疑檔案', '下載資料夾有兩個練習用的假病毒', { files: { '下載/免費遊戲外掛.exe': { text: '', threat: true }, '下載/中獎通知.exe': { text: '', threat: true } } }],
    ['🐢 程式當掉了', '有一個沒有回應的程式，練習用工作管理員結束它', { hung: true }],
    ['🗑️ 資源回收筒有東西', '練習還原與清空', { files: { '文件/舊報表.xlsx': '', '文件/草稿.txt': '草稿' }, recycle: ['文件/舊報表.xlsx', '文件/草稿.txt'] }],
    ['📝 文書練習', '打開文書處理，練習粗體、置中、存檔', { files: { '文件/公告.docx': '<p>社區公告</p><p>本週六上午 9 點清洗水塔，請大家多多配合。</p>' }, open: [{ app: 'writer', data: { file: '文件/公告.docx' } }] }],
  ];
  const ACT = { click: '按一下左鍵', dblclick: '連按兩下左鍵', rclick: '按一下右鍵', drag: '拖曳', key: '按鍵盤', hover: '滑鼠停在', set: '調整', type: '輸入文字', select: '選取文字' };

  global.App.register('lab', {
    render(main) {
      const host = h('div', { class: 'lab-sim' });
      const log = h('ol', { class: 'lab-log', reversed: true });
      const scenes = h('div', { class: 'lab-scenes' }, SCENES.map(([t, d, sc]) => h('button', { class: 'step', onclick: () => this.load(sc, t) }, h('b', {}, t), h('small', {}, d))));
      main.append(h('section', { class: 'card' }, h('h2', {}, '🧪 虛擬練習場'),
        h('p', { class: 'muted' }, '這是一台可以自由操作的虛擬 Windows 11：不計分、不算進度，怎麼按都不會弄壞真正的電腦。選一個情境開始，右邊會顯示您每一個操作，幫您分辨左鍵、右鍵和連按兩下。')),
      h('div', { class: 'lab' },
        h('div', {}, h('section', { class: 'card' }, h('h4', {}, '選擇情境'), scenes)),
        h('div', { class: 'lab-main' }, host),
        h('section', { class: 'card lab-list' }, h('h4', {}, '您剛剛做了什麼'), log,
          h('button', { onclick: () => { log.innerHTML = ''; } }, '清除紀錄'))));
      this.log = log;
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
      this.sim = X.create(host, saved ? { state: saved } : {});
      if (saved) this.sim.render();
      this.sim.on((ev) => {
        if (!ACT[ev.a] && ev.a !== 'fs') return;
        const txt = ev.a === 'fs' ? '📁 檔案：' + ({ copy: '複製', move: '搬移', delete: '刪除', restore: '還原', create: '新增', rename: '重新命名', save: '儲存', empty: '清空資源回收筒' }[ev.op] || ev.op) + '「' + (ev.l || '') + '」'
          : ACT[ev.a] + (ev.a === 'key' ? '：' + X.keyLabel(ev.keys) : (ev.l ? '：' + ev.l : ''));
        log.prepend(h('li', { class: ev.a }, txt));
        while (log.children.length > 60) log.lastChild.remove();
        clearTimeout(this.st); this.st = setTimeout(() => this.save(), 1500);
      });
    },
    load(sc, t) {
      this.sim.reset(JSON.parse(JSON.stringify(sc)));
      this.log.prepend(h('li', { class: 'sys' }, '— 換成情境：' + t + ' —'));
      this.save();
    },
    save() { try { if (this.sim) localStorage.setItem(KEY, this.sim.serialize()); } catch (e) { /* 空間不足就不存 */ } },
    leave() { this.save(); if (this.sim) this.sim.destroy(); this.sim = null; },
  });
})(window);
