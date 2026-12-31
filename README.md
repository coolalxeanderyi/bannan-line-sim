# 板南線模擬器

在瀏覽器裡駕駛或搭乘台北捷運板南線，頂埔到南港展覽館全線 23 站。以 Three.js 製作，不需編譯，可直接放上 GitHub Pages。

## 執行
```
npm start        # http://localhost:8080
npm test         # 路線與行車物理測試
node tools/e2e.mjs drive   # 或 ride、mouse、ways <起> <迄>（逐站搭電扶梯、樓梯、電梯），需要 Playwright
node tools/looks.mjs <資料夾> 0,1,2   # 車站截圖；車廂用 tools/car.mjs
```

## 操作
| | 鍵盤 |
|---|---|
| 開捷運 | W 出力、S 煞車、N 惰行、D 開關門、空白鍵緊急煞車、R 後退、C 視角、H 喇叭、B 關門廣播 |
| 搭捷運 | WASD 走動、Shift 快走、E 坐下（電梯內為立即關門）、F 快轉 |

移動滑鼠即可轉頭，不必按住按鍵。Tab 放開游標以點選畫面按鈕，Esc 暫停；駕駛時滾輪可推主控制器。電扶梯站著就會到，方向相反的一側不能進入。電梯靠近後自動開門，進車廂後自動關門。

手機可用畫面上的按鈕、主控制器與搖桿。觸控裝置以拖曳轉頭。

## 放入廣播音檔
音檔放在 `audio/`，並在 `audio/manifest.json` 的 `files` 對應代號。沒有對應的廣播會改用瀏覽器語音合成。值可以是一個檔名，或依序播放的多個檔名。

| 代號 | 時機 |
|---|---|
| `next_BL12` | 離站後「下一站」（有音檔才播） |
| `arrive_BL12` | 即將到站 |
| `platform_E`、`platform_W` | 月台列車進站（E 往南港展覽館、W 往頂埔） |
| `closing` | 「車門即將關閉」，駕駛按 B 播放 |
| `psa_1` 至 `psa_5` | 長區間的宣導廣播 |

代號後可加 `_E` 或 `_W` 區分方向，例如 `arrive_BL23_E`。

## 錄音來源與授權
- `audio/hippo/`：全線 23 站到站廣播、開門側、關門與部分宣導廣播，由 [@ShippoHsuVlog](https://www.youtube.com/@ShippoHsuVlog) 錄製，取自[台北捷運廣播選播](https://hippoinwindow20.github.io/trtc/)，已依該站要求告知站長。以 `tools/hippo.mjs` 匯入。再利用前請自行向站長告知。
- `audio/` 其餘檔案（開關門聲、警示音、讓座宣導等）：取自 Petrix Huang 的[台北捷運廣播模擬程式](https://petrix.me/trtc)（[YouTube](https://www.youtube.com/PetrixHuangChannel)），以[創用 CC 姓名標示－非商業性－相同方式分享 3.0 台灣](https://creativecommons.org/licenses/by-nc-sa/3.0/tw/)釋出，已轉為 MP3。

原始音檔版權為臺北捷運公司所有。月台列車進站廣播沒有錄音，以瀏覽器語音合成。

## 資料依據
- 各站樓梯、電扶梯、電梯、出口、閘門、詢問處、廁所等的前後位置，量自臺北捷運公司各站[車站剖面相關位置圖](https://www.metro.taipei/)，資料在 `js/layout.js`。
- 牆色、天花板、柱型、月台門與挑高參考各站實景影片與照片。
- 車廂內裝依 C321 型車內照片（[維基共享資源](https://commons.wikimedia.org/wiki/File:C321_1120_interior_on_Bannan_Line_20191226.jpg)），以及[車廂空間優化報導](https://www.nownews.com/news/6851290)：第 2 至 5 節拆除車門中央立柱、減少座椅、加裝橫向扶桿，第 3、4 節相鄰處為親子友善區。
- 車門上方螢幕參考[板南線數位列車](https://www.techbang.com/posts/93821-taipei-mrt-smart-display-metro-pokemon)的 48 吋液晶顯示器，並非每列車都有。

## 與實際不同之處
- 官方剖面圖是示意圖，不按比例，也沒有橫向位置。樓梯寬度、電扶梯台數與方向、出口位於哪一側牆、站體尺寸都是推定。
- 府中與西門實際為上下疊式月台，模型仍為單層島式，一律左側開門。忠孝新生、忠孝復興、台北車站等沒有做出轉乘路線的月台。
- 台北車站剖面圖未標出完整月台範圍，樓梯與出口位置為推定；月台編號（3、4）與西門（1、3）對應的行車方向待確認。
- 穿堂層的牆面沿用月台的顏色，沒有逐站照片可對照。公共藝術沒有重現，海報、廣告與告示為自行繪製。
- 被移除的座椅位置、滅火器與海報位置為推定。車輛外觀參考影片，沒有依照官方圖面。
- 車站座標為近似值，隧道曲線與坡度由程式產生；時刻、速限與停站時間為模擬值。

Three.js 採 MIT 授權，見 `vendor/LICENSE`。
