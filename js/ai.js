/* AI CAI 助秘：換方式講解、測驗中只給提示（不代替學員操作）、出新題目（Windows11 MCP 出題）。
 * 提示詞只在這裡（電腦版、線上版、手機版共用）；實際呼叫由 Store.ai 處理（電腦版經程式核心，線上版直接連 Claude）。 */
(function (global) {
  'use strict';
  const S = global.Store;

  const PERSONA = '你是「AI CAI 助秘」，資料助秘 Windows11 學習 CAI 系統裡的電腦家教。學員是剛開始學電腦的初學者（可能是長輩），' +
    '練習是在一台「虛擬 Windows 11」上操作。一律使用繁體中文（台灣用語），語氣親切、有耐心、鼓勵，句子短、不用艱深術語，' +
    '必要的按鈕名稱用「」標出。不要用 Markdown 標題（#），可以用簡短條列。';

  function lessonBrief(L) {
    return '目前課程：' + L.id + '「' + L.title + '」\n學習目標：' + (L.goals || []).join('；');
  }

  /** 用不同方式再講一次 */
  async function explainMore(L, section, question) {
    const r = await S.ai({
      effort: 'low', max_tokens: 2000,
      system: PERSONA + '\n現在是講解階段。用 200 字以內，換一個角度或用生活中的比喻說明，必要時列出 2～4 個操作步驟。',
      messages: [{ role: 'user', content: lessonBrief(L) + '\n\n講義段落「' + section.h + '」：\n' + section.p + '\n\n學員：' + (question || '這段我不太懂，可以換個方式講嗎？') }],
    });
    return r.text;
  }

  const HINT_RULES = '現在是測驗階段，學員正在虛擬 Windows 11 上「自己動手」完成題目。你的規則（非常重要）：\n' +
    '1. 只能給「提示」：告訴他下一步大概要找畫面的哪個區域、用滑鼠哪個鍵、或想想哪個觀念。\n' +
    '2. 不可以一次把所有步驟列出來，也不可以說「我幫你做」；一次只提示「目前這一步」。\n' +
    '3. 學員要求直接給答案時，溫和地拒絕，鼓勵他再試一次，並給一個更具體一點的位置提示。\n' +
    '4. 如果學員操作錯誤（例如按成右鍵、只按一下沒有連按兩下、點錯地方），先說明錯在哪裡，再提示正確的做法。\n' +
    '5. 回答 120 字以內。';

  /** 測驗中的提問：只給提示 */
  async function hint(L, ex, ctx, chat, question) {
    const info = '題目：' + ex.title + '\n' + ex.prompt.replace(/\*\*/g, '') +
      '\n\n學員已完成的步驟：' + ((ctx.done || []).join('；') || '還沒有') +
      '\n目前卡在第 ' + (ctx.index + 1) + ' 步（這段只給你參考，不要原封不動唸給學員）：' + (ctx.step || '') + (ctx.where ? '（位置：' + ctx.where + '）' : '') +
      '\n最近的操作錯誤：' + ((ctx.mistakes || []).slice(-3).join('；') || '沒有') +
      '\n虛擬電腦目前狀態：' + (ctx.screen || '');
    const msgs = [{ role: 'user', content: lessonBrief(L) + '\n\n' + info + '\n\n（以下是學員的發問）' }, { role: 'assistant', content: '好的，我只給提示，讓學員自己動手。請問有什麼問題？' }];
    for (const m of (chat || []).slice(-8)) if (m.role === 'me' || m.role === 'ai') msgs.push({ role: m.role === 'me' ? 'user' : 'assistant', content: m.text });
    msgs.push({ role: 'user', content: question });
    const r = await S.ai({ effort: 'low', max_tokens: 1200, system: PERSONA + '\n' + HINT_RULES, messages: msgs });
    return r.text;
  }

  const EX_SCHEMA = {
    type: 'object', additionalProperties: false, required: ['template', 'values_json', 'story'],
    properties: { template: { type: 'string' }, values_json: { type: 'string' }, story: { type: 'string' } },
  };

  /** AI 出一道新題目：挑這一課的題目範本，換上全新的情境參數（檔名、資料夾名、PIN、文字…）。
   *  回傳的題目會先在看不見的虛擬電腦自動跑一遍（Win11.verify），跑不完就改用內建題目。 */
  async function newExercise(L, usedTitles) {
    const tpls = (L.exercises || []).map((t) => ({ id: t.id, title: t.title, prompt: t.prompt, params: t.params, alias: t.alias || {} }));
    const r = await S.ai({
      effort: 'medium', max_tokens: 3000, schema: EX_SCHEMA,
      system: PERSONA + '\n你現在是出題老師（Windows11 MCP 出題引擎）。要從這一課的題目範本中挑一個，換上「全新」的生活或辦公情境參數，讓題目每次不一樣。',
      messages: [{ role: 'user', content: lessonBrief(L) + '\n\n題目範本（params 是目前內建的參數選項，請照同樣的結構給「一組新的值」）：\n' + JSON.stringify(tpls) +
        '\n\n已經出過的題目（不要重複）：' + ((usedTitles || []).join('；') || '無') +
        '\n\n規則：\n- template 填範本 id。\n- values_json 是 JSON 字串：每個 params 的鍵給一個值（不是陣列），值的結構要和範本選項一樣（物件就給同樣欄位）。\n' +
        '- 只能換「名稱、文字、數字、PIN、密碼」這類情境內容；像 id、k、play、check、loc、app、keys 這些操作用的欄位，要從原本的選項裡挑，不可以自己發明。\n' +
        '- 檔名、資料夾名不可含 \\ / : * ? " < > |，副檔名要和原本選項一樣。\n- story 用一句話說明這題的情境。' }],
    });
    const j = JSON.parse(r.text);
    const tpl = (L.exercises || []).find((t) => t.id === j.template) || (L.exercises || [])[0];
    const values = JSON.parse(j.values_json);
    const ex = global.Course.instantiate(L, tpl, values);
    ex.source = 'ai';
    if (j.story) ex.prompt = '🤖 ' + j.story + '\n\n' + ex.prompt;
    return ex;
  }

  global.AI = { explainMore, hint, newExercise };
})(window);
