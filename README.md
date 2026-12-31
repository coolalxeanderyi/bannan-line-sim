# 板南線模擬器

在瀏覽器裡駕駛或搭乘台北捷運板南線，頂埔到南港展覽館全線 23 站。以 Three.js 製作，不需編譯，可直接放上 GitHub Pages。

## 執行
```
npm start        # http://localhost:8080
npm test         # 路線與行車物理測試
node tools/e2e.mjs drive   # 或 ride，需要 Playwright
```

## 操作
| | 鍵盤 |
|---|---|
| 開捷運 | W 出力、S 煞車、N 惰行、D 開關門、空白鍵緊急煞車、R 後退、C 視角、H 喇叭、B 關門廣播 |
| 搭捷運 | WASD 走動、拖曳轉頭、Shift 快走、E 坐下、F 快轉 |

手機可用畫面上的按鈕、主控制器與搖桿。P 或 Esc 暫停。

## 放入廣播音檔
音檔放在 `audio/`，並在 `audio/manifest.json` 的 `files` 對應代號。沒有對應的廣播會改用瀏覽器語音合成。值可以是一個檔名，或依序播放的多個檔名。

| 代號 | 時機 |
|---|---|
| `next_BL12` | 離站後「下一站」（有音檔才播） |
| `arrive_BL12` | 即將到站 |
| `platform_E`、`platform_W` | 月台列車進站（E 往南港展覽館、W 往頂埔） |
| `closing` | 「車門即將關閉」，駕駛按 B 播放 |
| `psa_1`、`psa_2` | 長區間的宣導廣播 |

代號後可加 `_E` 或 `_W` 區分方向，例如 `arrive_BL23_E`。

## 錄音來源與授權
`audio/` 內的錄音（台北車站到站廣播、開關門聲、警示音、關門與宣導廣播）取自 Petrix Huang 的[台北捷運廣播模擬程式](https://petrix.me/trtc)（[YouTube](https://www.youtube.com/PetrixHuangChannel)），以[創用 CC 姓名標示－非商業性－相同方式分享 3.0 台灣](https://creativecommons.org/licenses/by-nc-sa/3.0/tw/)釋出，已轉為 MP3。原始音檔版權為臺北捷運公司所有。

其餘 22 站目前沒有錄音，以瀏覽器語音合成國語和英語。

## 與實際不同之處
- 車站座標為近似值，隧道曲線與坡度由程式產生。
- 牆色、天花板、柱型、月台門與挑高中庭參考各站實景影片，樓梯、出口與月台尺寸則共用同一套格局。
- 車輛外觀參考 C321 型影片，沒有依照官方圖面。
- 時刻、速限與停站時間為模擬值。

Three.js 採 MIT 授權，見 `vendor/LICENSE`。
