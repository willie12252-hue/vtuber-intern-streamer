# 教博 VTuber 實習主播（2027 新北國際教育博覽會「NEXT！下一站，未來」）

這個倉庫是 [LangCore Live2D Studio](https://github.com/Misakago/langcore-live2d-studio)（AGPL-3.0）的修改版，
加上一個直式互動裝置「VTuber 實習主播」：出道取名 → 彩排表情 → 90 秒正式開台（聊天室、贊助、觀看數）→ 突發狀況 → 下播成績單。

- 直播頁：`stream.html`（建置後也複製成 `index.html`）
- 手機留言頁：`m.html`（現場 QR 掃了傳留言，會出現在直播聊天室）
- 原始碼：`src/stream/`
- 角色：`public/characters/ai-next-girl/`（原創「NEXT 少女」）
- 背景、標準字：`public/stream/`（取自活動主視覺）

## 建置
```bash
npm ci
npx vite build --config config/vite.stream.config.ts   # 輸出 dist-stream/
```
Cloudflare Pages：Build command 填上面那行，Output directory 填 `dist-stream`。

## 授權
沿用 AGPL-3.0。對外上線時，網頁底部要連到這份修改後的原始碼（AGPL 第 13 條）。
