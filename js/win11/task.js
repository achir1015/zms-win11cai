/* 題目引擎：看著虛擬 Windows 11 的事件，判斷學員每一步有沒有做對；做錯時產生「針對錯誤」的提示。
 *
 * 題目的步驟（step）：
 *   { say: '這一步要做什麼（完成後才顯示）', do: 'click|dblclick|rclick|drag|key|type|set|hover|wait', t: '目標代號', keys, to, toT, text, value,
 *     check: { 狀態條件 }   ← 有 check 時以「狀態」判斷完成（不管用什麼方法做到）；沒有 check 時要做出指定的動作
 *     any: [ {do, t}, … ]    ← 其他也算對的動作
 *     wrong: [ { do, t, say } ] ← 常見錯誤與提示
 *     where: '位置提示（錯第二次才給）', strict: true（點錯任何東西都提示）, play: [ 自動示範用的步驟 ] }
 */
(function (global) {
  'use strict';
  const X = global.Win11;

  const ACT_NAME = { click: '按一下左鍵', dblclick: '連按兩下左鍵', rclick: '按一下右鍵', drag: '按住左鍵拖曳', key: '按鍵盤', hover: '把滑鼠移過去停一下', set: '調整', type: '打字' };

  function tmatch(t, pat) {
    if (!pat) return true;
    return String(pat).split('|').some((p) => (p.endsWith('*') ? String(t || '').startsWith(p.slice(0, -1)) : t === p));
  }
  function evMatch(ev, s) {
    if (!s || !s.do) return false;
    if (s.do === 'key') return ev.a === 'key' && X.normKeys(ev.keys) === X.normKeys(s.keys);
    if (ev.a !== s.do) return false;
    if (!tmatch(ev.t, s.t)) return false;
    if (s.do === 'drag' && s.to && ev.to !== s.to) return false;
    if (s.do === 'set' && s.value !== undefined && String(ev.value) !== String(s.value)) return false;
    return true;
  }

  const QUIET = ['open', 'close', 'setting', 'clip', 'scan', 'update', 'web', 'app', 'user', 'bt', 'calc', 'photo', 'pin', 'unpin', 'print', 'type', 'select', 'usb'];

  /** 分析一個沒有完成這一步的事件：回傳錯誤說明（字串）或 null（不算錯） */
  function mistake(sim, ex, s, ev, run) {
    const lab = (t) => sim.label(t);
    // 1. 題目寫好的常見錯誤
    for (const w of s.wrong || []) if ((w.do && evMatch(ev, w)) || (w.ev && ev.a === w.ev && tmatch(ev.t, w.t) && (!w.op || ev.op === w.op))) return w.say;
    // 2. 危險或不對的系統操作
    if (ev.a === 'fs' && ev.op === 'delete' && !(s.allowDelete || ex.allowDelete)) return '您刪除了「' + (ev.l || '') + '」，這不是題目要的。沒關係：可以按 Ctrl＋Z 復原，或到「資源回收筒」把它還原。';
    if (ev.a === 'fs' && ev.op === 'empty' && !(s.allowDelete || ex.allowDelete)) return '資源回收筒被清空了！清空之後檔案就救不回來，以後要先確認裡面沒有需要的檔案。';
    if (ev.a === 'usb' && ev.t === 'usb:unsafe') return '隨身碟沒有先「安全地移除」就直接拔出，檔案可能會損毀。正確順序：先按工作列右下角的隨身碟圖示 →「退出」→ 看到「可以安全地移除」再拔。';
    if (ev.a === 'pinfail') return 'PIN 輸入錯誤。請看題目上的 PIN 碼，一個數字一個數字慢慢輸入。';
    if (ev.a === 'wifiFail') return 'Wi-Fi 密碼不正確。密碼要分大小寫，請照題目給的密碼重新輸入。';
    if (ev.a === 'nosel') return '要先「選取（反白）」文字，再按格式按鈕：在文字的開頭按住左鍵，拖曳到結尾再放開。';
    if (ev.a === 'warn') return '還有檔案沒有儲存！關機或關閉前，要先存檔，不然剛剛打的內容會不見。';
    if (ev.a === 'nosave' && !s.allowNoSave) return '您選了「不要儲存」，剛剛的內容沒有存起來。題目要記得存檔喔。';
    if (ev.a === 'scene' && ev.t === 'scene:off' && !s.check?.scene) return '電腦被關機了，這不是這一步要做的。重新開機（按主機的電源鍵）後再試一次。';
    if (ev.a === 'task' && /^task:end:bg/.test(ev.t)) return '那是 Windows 的系統背景程式，不建議結束。要結束的是「沒有回應」的那一個。';
    if (QUIET.includes(ev.a) || ev.a === 'fs' || ev.a === 'scene' || ev.a === 'task' || ev.a === 'nosave') return null;
    // 3. 滑鼠：同一個目標、動作不對
    if (s.do && s.t && tmatch(ev.t, s.t) && ev.a !== s.do && ['click', 'dblclick', 'rclick', 'drag'].includes(ev.a)) {
      if (s.do === 'dblclick' && ev.a === 'click') return '只按了一下喔！要「連按兩下」：在同一個位置，快速地連續按兩次左鍵（中間不要停頓、滑鼠不要移動）。';
      if (s.do === 'dblclick' && ev.a === 'rclick') return '您按的是滑鼠「右鍵」（會跳出選單）。這一步要用「左鍵」快速連按兩下。按 Esc 可以關掉選單。';
      if (s.do === 'click' && ev.a === 'rclick') return '您按到滑鼠「右鍵」了，右鍵會跳出選單。這一步只要按「左鍵」一下就好。按 Esc 關掉選單再試一次。';
      if (s.do === 'click' && ev.a === 'dblclick') return null;
      if (s.do === 'rclick') return '這一步要按滑鼠的「右鍵」（右邊那顆按鍵），才會出現選單喔。您剛剛按的是' + (ev.a === 'dblclick' ? '左鍵兩下' : '左鍵') + '。';
      if (s.do === 'drag') return '這一步要「拖曳」：在' + lab(s.t) + '上按住左鍵不要放，移動到目的地後再放開。';
    }
    // 4. 鍵盤
    if (ev.a === 'key' && s.do === 'key') {
      if (/^(enter|esc|tab|backspace)$/.test(ev.keys)) return null;
      return '您按的是「' + X.keyLabel(ev.keys) + '」。這一步需要的按鍵不一樣，再看看題目；組合鍵要先按住前面的鍵（例如 Ctrl）不放，再按後面的字母鍵。';
    }
    if (ev.a === 'hw' || /^hw:/.test(ev.t || '')) {
      if (ev.t === 'hw:monitor-power') return '那是「螢幕」的電源按鈕，只會打開螢幕。要開電腦，要按「主機」上的電源鍵（通常有 ⏻ 符號）。';
      if (ev.t === 'hw:monitor' || ev.t === 'hw:tower' || ev.t === 'hw:keyboard' || ev.t === 'hw:touchpad') return '您按到「' + clean(lab(ev.t)) + '」了。找找看哪裡有 ⏻ 電源符號？';
    }
    // 5. 點錯位置（嚴格模式、或點到很像的東西）
    if (['click', 'dblclick', 'rclick'].includes(ev.a) && ev.t) {
      const strict = s.strict || ex.strict;
      const near = s.near && s.near.some((p) => tmatch(ev.t, p));
      if ((strict || near) && s.t && !tmatch(ev.t, s.t)) {
        if (ev.t === 'desk' && !strict) return null;
        return '您' + (ACT_NAME[ev.a] || '按') + '的是「' + clean(ev.l || lab(ev.t)) + '」，這一步要找的不是它。' + (s.do ? '想想看要' + (ACT_NAME[s.do] || '操作') + '哪裡？' : '');
      }
    }
    return null;
  }
  const clean = (s) => String(s || '').replace(/^「|」$/g, '').replace(/^「(.*)」(.*)$/, '$1$2');

  const T = {};
  T.start = function (sim, ex, o) {
    o = o || {};
    const steps = ex.steps || [];
    const run = { cur: 0, errors: 0, stepErr: {}, done: false, log: [], stopped: false, mistakes: [] };
    let lastClick = null;
    run.lastWasClick = (ev) => { const r = lastClick && lastClick.t === ev.t && Date.now() - lastClick.at < 3000; return !!r || true; };
    const advance = (ev) => {
      let moved = false, used = false;
      while (run.cur < steps.length) {
        const s = steps[run.cur];
        let ok;
        if (s.check) ok = sim.check(s.check);
        else { ok = !used && ev && (evMatch(ev, s) || (s.any || []).some((x) => evMatch(ev, x))); if (ok) used = true; }
        if (!ok) break;
        run.log.push({ step: run.cur, at: Date.now() });
        if (o.onStep) o.onStep(run.cur, s);
        run.cur++; moved = true;
      }
      if (run.cur >= steps.length && !run.done) { run.done = true; if (o.onDone) o.onDone(run); }
      return moved;
    };
    const off = sim.on((ev) => {
      if (run.stopped || run.done) return;
      if (ev.a === 'click') lastClick = { t: ev.t, at: Date.now() };
      const s = steps[run.cur];
      if (!s) return;
      if (advance(ev)) return;
      if (sim.playing) return;
      const msg = mistake(sim, ex, s, ev, run);
      if (msg) {
        run.errors++;
        const n = run.stepErr[run.cur] = (run.stepErr[run.cur] || 0) + 1;
        let full = msg;
        if (n >= 2 && s.where) full += '\n💡 位置提示：' + s.where;
        run.mistakes.push({ step: run.cur, msg, at: Date.now() });
        if (o.onMistake) o.onMistake({ msg: full, raw: msg, ev, step: s, index: run.cur, count: n });
      }
    });
    const poll = setInterval(() => { if (!run.stopped && !run.done && steps[run.cur] && steps[run.cur].check) advance(null); }, 400);
    run.stop = () => { run.stopped = true; off(); clearInterval(poll); };
    run.steps = steps;
    run.check = () => advance(null);
    setTimeout(() => advance(null), 50);
    return run;
  };

  /** 自動示範（與 AI 出題檢查）用的步驟 */
  T.solution = function (ex) {
    const out = [];
    for (const s of ex.steps || []) {
      if (s.play) out.push(...s.play.map((p) => Object.assign({ say: s.say }, p)));
      else if (s.do) out.push(s);
      else if (s.check) out.push({ do: 'wait', check: s.check, say: s.say });
    }
    return out;
  };

  T.actName = ACT_NAME;
  global.Win11Task = T;
})(window);
