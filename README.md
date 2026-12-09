# 資料助秘Windows11學習CAI

從零開始學 Windows 11 的 CAI（電腦輔助教學）系統：開機、滑鼠、鍵盤、檔案總管、複製貼上刪除搬移、壓縮解壓縮、USB 隨身碟、顯示設定、防毒、上網、帳戶與軟體，共 **8 篇 52 課**。
每一課先講解、看**示範動畫**，再到系統內建的**虛擬 Windows 11** 上親手操作；按錯（例如按成右鍵、只按一下沒連按兩下、點錯位置）時，「AI CAI 助秘」會馬上說明錯在哪裡，**只給提示、不替學員操作**。不限時間，**沒通過不能往下一課**。

開發：吳玉柱 先生 與 Claude AI Opus 5.5

## 功能

- **虛擬 Windows 11 練習平台**：自行繪製的模擬畫面（桌機主機＋螢幕、筆電上蓋、開機／鎖定／PIN 登入、桌面、開始功能表、工作列、快速設定、檔案總管、記事本、文書處理、設定、Windows 安全性、Edge、剪取工具、工作管理員、小算盤、Microsoft Store、USB 隨身碟插拔、虛擬鍵盤），完全不會動到真正的電腦
- **上課三階段**：
  1. 講解：旁邊的虛擬畫面用紅框指出要按的地方，配真人語音；看不懂可以請助秘換個方式講
  2. 示範動畫：紅色游標自己在虛擬畫面上移動、點擊、拖曳，字幕＋真人語音說明每一步，可調速度
  3. 實作測驗：Windows11 MCP 佈置練習環境 → 學員親手操作 → 2 題觀念選擇題全對才通過
- **按錯立即提示**：滑鼠左右鍵、按一下與連按兩下、主機與螢幕電源鍵、沒存檔就關機、直接拔隨身碟、複製與搬移搞混…都有針對性的說明；「給我提示」由淺入深三層（要做什麼 → 位置 → 紅框指出）
- **出題有變化**：每課 1～3 個題目範本 × 多組參數，共 248 種變化，優先出還沒做過的；也可以請 AI 換新情境出題（先在看不見的虛擬電腦上自動試做通過才給學員）
- **AI CAI 助秘**：使用 Claude API 金鑰；沒設金鑰也有內建提示
- **學習紀錄**：每次上課的日期、時間、每一步、操作錯誤與提示、發問、測驗結果、暫停，進度百分比；老師可看全班
- **暫停與暫時下課**：計時暫停；連虛擬電腦當時的畫面、做到第幾步、對話都會存檔，下次從同一個地方繼續
- **虛擬練習場**：8 種情境自由練習，即時顯示「剛剛按了左鍵／右鍵／連按兩下」
- **MCP 伺服器**：`ZMSWin11CAI.exe --mcp --user 帳號`，讓 Claude Desktop／Claude Code 當家教（講解、出題、查操作錯誤、提示、觀念題）
- **語音動態教學**：真人聲音（IndexTTS 照真人錄音樣本產生）配合聚光框一步一步介紹系統
- **虛擬範例**：一鍵建立範例老師、學員帳號與上課紀錄

## 平台

| 平台 | 說明 |
|---|---|
| Windows 11 | 安裝檔 `ZMSWin11CAI-Setup-<版本>.exe`，內建 MariaDB（埠 3778）、帳號權限、程式內更新 |
| 線上版 | 同一份網頁放在 GitHub Pages，資料存在瀏覽器（規劃中） |
| macOS | `.dmg`（規劃中） |
| iPhone／iPad | 線上安裝頁（規劃中） |
| Android | `.apk`（規劃中） |

## 開發

```powershell
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python main.py              # 電腦版
.venv\Scripts\python main.py --web 8780   # 只開伺服器，瀏覽器開 http://127.0.0.1:8780/?k=dev
.venv\Scripts\python tools\build_course.py    # 產生課程資料 assets/course
.venv\Scripts\python tools\check_course.py    # 檢查課程結構
.venv\Scripts\python tools\build_windows.py   # 產生安裝檔
```

- 虛擬 Windows 11：`js/win11/core.js`（畫面、操作、情境、狀態判斷、示範動畫）、`apps.js`（內建程式）、`task.js`（題目步驟與錯誤提示）；單獨測試頁 `tests/sim.html`
- 題目自動檢查：瀏覽器開 `tests/verify.html`，主控台執行 `runAll()`，每種題目變化都要能自動完成
- 課程格式：`docs/課程格式.md`
- 圖示：`tools/make_icon.py`；真人語音：`tools/make_voice.py`（Hugging Face 權杖放 `data/hf_token.txt`，不會進 git）
- `packaging/mariadb` 不進 git，從其他資料助秘系統複製

## 課程來源

課程主題參考《Windows11 制霸攻略》（博碩文化）、《Windows 11 的第一次接觸》的章節安排，以及微軟「Windows 11 使用指南」影片的主題；講解、示範與題目全部為本系統原創撰寫，未收錄書籍內容。
虛擬 Windows 11 為本系統自行繪製的模擬畫面，不是微軟的軟體；Windows、Microsoft Edge 等名稱為微軟公司的商標。

## 授權

- 程式：GPL-3.0
- 思源黑體 Noto Sans TC（OFL）
