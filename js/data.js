// 路線與車站資料。網址加 ?line=代碼 選擇路線，各線資料在 js/lines/。
// 轉乘標誌
export const TRANSFERS = {
  BL: { zh: '板南線', en: 'Blue Line', color: '#0070bd' }, R: { zh: '淡水信義線', en: 'Red Line', color: '#e3002c' }, G: { zh: '松山新店線', en: 'Green Line', color: '#008659' },
  O: { zh: '中和新蘆線', en: 'Orange Line', color: '#f8b61c' }, BR: { zh: '文湖線', en: 'Brown Line', color: '#c48c31' }, Y: { zh: '環狀線', en: 'Circular Line', color: '#fedb00' },
  LB: { zh: '三鶯線', en: 'Sanying Line', color: '#4fb4d3' }, LG: { zh: '萬大線', en: 'Wanda Line', color: '#a1d884' }, K: { zh: '安坑輕軌', en: 'Ankeng LRT', color: '#8a7a46' }, V: { zh: '淡海輕軌', en: 'Danhai LRT', color: '#d94f42' },
  TRA: { zh: '臺鐵', en: 'Taiwan Railways', color: '#1c3f94' }, HSR: { zh: '高鐵', en: 'Taiwan High Speed Rail', color: '#ca4f0f' }, A: { zh: '桃園機場捷運', en: 'Taoyuan Airport MRT', color: '#8246af' },
};
export const DARK_TEXT = new Set(['Y', 'O', 'LG', 'G2', 'R2']);
// 可遊玩的路線。t：主題色、car：車型、mc：駕駛室編號牌顏色
export const LINES = {
  BL: { zh: '板南線', en: 'Bannan Line', color: '#0070bd', car: 'C321', dep: '頂埔 ⇄ 南港展覽館', n: 23 },
  R: { zh: '淡水信義線', en: 'Tamsui-Xinyi Line', color: '#e3002c', car: 'C381', dep: '廣慈/奉天宮 ⇄ 淡水', n: 28 },
  G: { zh: '松山新店線', en: 'Songshan-Xindian Line', color: '#008659', car: 'C371', dep: '新店 ⇄ 松山', n: 19 },
  O: { zh: '中和新蘆線（迴龍）', en: 'Zhonghe-Xinlu Line', color: '#f8b61c', car: 'C371', dep: '南勢角 ⇄ 迴龍', n: 21 },
  O2: { zh: '中和新蘆線（蘆洲）', en: 'Zhonghe-Xinlu Line', color: '#f8b61c', car: 'C371', dep: '南勢角 ⇄ 蘆洲', n: 17, pre: 'O' },
  BR: { zh: '文湖線', en: 'Wenhu Line', color: '#c48c31', car: 'BT', dep: '動物園 ⇄ 南港展覽館', n: 24 },
  Y: { zh: '環狀線', en: 'Circular Line', color: '#fedb00', car: 'YL', dep: '大坪林 ⇄ 新北產業園區', n: 14 },
  R2: { zh: '新北投支線', en: 'Xinbeitou Branch', color: '#f08ba0', car: 'C371B', dep: '北投 ⇄ 新北投', n: 2, pre: 'R' },
  G2: { zh: '小碧潭支線', en: 'Xiaobitan Branch', color: '#cfdb00', car: 'C371B', dep: '七張 ⇄ 小碧潭', n: 2, pre: 'G' },
};
const want = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('line') : globalThis.process?.env?.LINE;
export const LID = LINES[want] ? want : 'BL';
export const LINE = LINES[LID], LINE_COLOR = LINE.color, LINE_PRE = LINE.pre || LID, LINE_ZH = LINE.zh.replace(/（.*/, '');
export const LINE_TEXT = DARK_TEXT.has(LID) || DARK_TEXT.has(LINE_PRE) && LID === 'O2' ? '#1c1c1c' : '#fff';
const DATA = (await import(`./lines/${LID}.js`)).default;
export const GEO = DATA.geo;
export const STATIONS = DATA.st.map((s, i) => ({ i, code: s.c, zh: s.zh, en: s.en, transfers: s.tr || [], ty: s.ty, raw: s, look: s.look || lookOf(s), plat: s.plat }));
// 沒有實景照片可對照的車站：依站碼從下列色板組合，讓各站可以區分
function lookOf(s) {
  const n = [...s.c].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7), pk = (a, k) => a[(n >>> k) % a.length], out = !'UKT'.includes(s.ty) && s.ty !== 'SU' && !(s.ty === 'SK' && s.c[0] !== 'Y');
  const wall = pk(['#cdc7b6', '#a9b4b8', '#d8cba9', '#8f8478', '#b7c4b4', '#c9a988', '#9fb0c4', '#d9dcd6', '#a08a94', '#7f9492', '#c4b7a0', '#b3a08a', '#8c9aa8'], 0), alt = pk(['#4f7f9f', '#8a5a44', '#3f6f5c', '#b98534', '#6a5a86', '#9c4a44'], 5);
  return { wall, alt, pat: pk([null, null, 'check', 'stripe', null], 9), ceil: [pk(out ? ['linear', 'panel', 'linear'] : ['panel', 'linear', 'grid', 'gloss', 'coffer', 'panel'], 12), pk(['#d5d2c8', '#aeb4b7', '#c9ced0', '#8d9294', '#cdbf9f', '#dfe2e0'], 15)], col: [pk(['square', 'round', 'steel', 'square'], 18), pk(['#d9d6cc', '#e4e6e2', '#c3c8ca', '#d6d2c6', '#ebe4d2'], 20)], floor: pk(['#cdc6b9', '#bdb5a8', '#c9c6c0', '#d2cec4', '#a39c91', '#c4bdb0'], 23) };
}

// ── 車型尺寸（公尺）──
const HEAVY = { len: 23.5, n: 6, hw: 1.6, dz: [-1.5, -.5, .5, 1.5].map(k => k * 23.5 / 4), pl: 72 };
const SPEC = {
  C321: HEAVY, C371: HEAVY, C381: HEAVY, C371B: { ...HEAVY, n: 3 },
  BT: { len: 13.78, n: 4, hw: 1.28, dz: [-3.3, 3.3], pl: 31 },
  YL: { len: 17.1, n: 4, hw: 1.33, dz: [-5.7, 0, 5.7], pl: 37.5 },
};
export const CAR = LINE.car, SP = SPEC[CAR], RUBBER = CAR === 'BT', DRIVERLESS = CAR === 'BT' || CAR === 'YL';
export const CAR_LEN = SP.len, CARS = SP.n, CAR_HW = SP.hw, TRAIN_LEN = CAR_LEN * CARS, DOOR_Z = SP.dz;
export const PLAT = SP.pl;                 // 月台半長
export const PX = 4.98;                    // 島式月台邊緣
export const EDGE = CAR_HW + .12;          // 月台邊緣到軌道中心
export const TRACK_X = PX + EDGE;          // 島式月台：軌道中心與路線中心距離
export const OPEN_X = CAR_HW + .5;         // 高架與平面段：雙線並行時的距離
export const FLOOR_Y = 1.1;
export const CAB_L = DRIVERLESS ? .5 : 1.9; // 車頭設備區長度：無人駕駛列車沒有隔間
// 相鄰車廂是否貫通：文湖線兩節一組，組間不通
export const joined = (i, q) => i + q >= 0 && i + q < CARS && !(RUBBER && Math.min(i, i + q) === 1);
export const STATION_HALF = PLAT + 8;      // 車站軌道區半長
export const DOORS_Z = []; for (let i = 0; i < CARS; i++) for (const z of DOOR_Z) DOORS_Z.push(z + (i - (CARS - 1) / 2) * CAR_LEN);

// 北捷依里程計費的級距
export function fare(km) {
  const t = [[5, 20], [8, 25], [11, 30], [14, 35], [17, 40], [20, 45], [23, 50], [27, 55], [31, 60]];
  for (const [k, f] of t) if (km <= k) return f;
  return 65;
}
export const terminal = dir => STATIONS[dir > 0 ? STATIONS.length - 1 : 0];
