// 板南線車站資料。座標為近似值（公尺級誤差），用來產生路線形狀與站距。
const T = {
  R: { zh: '淡水信義線', en: 'Red Line', color: '#e3002c' },
  G: { zh: '松山新店線', en: 'Green Line', color: '#008659' },
  O: { zh: '中和新蘆線', en: 'Orange Line', color: '#f8b61c' },
  BR: { zh: '文湖線', en: 'Brown Line', color: '#c48c31' },
  Y: { zh: '環狀線', en: 'Circular Line', color: '#fedb00' },
  LB: { zh: '三鶯線', en: 'Sanying Line', color: '#4fb4d3' },
  TRA: { zh: '臺鐵', en: 'Taiwan Railways', color: '#1c3f94' },
  HSR: { zh: '高鐵', en: 'Taiwan High Speed Rail', color: '#ca4f0f' },
  A: { zh: '桃園機場捷運', en: 'Taoyuan Airport MRT', color: '#8246af' },
};
export const TRANSFERS = T;
// [代碼, 中文, 英文, 緯度, 經度, 轉乘]
export const STATIONS = [
  ['BL01', '頂埔', 'Dingpu', 24.9601, 121.4205, ['LB']],
  ['BL02', '永寧', 'Yongning', 24.9668, 121.4361, []],
  ['BL03', '土城', 'Tucheng', 24.9732, 121.4443, []],
  ['BL04', '海山', 'Haishan', 24.9853, 121.4487, []],
  ['BL05', '亞東醫院', 'Far Eastern Hospital', 24.9982, 121.4525, []],
  ['BL06', '府中', 'Fuzhong', 25.0084, 121.4593, []],
  ['BL07', '板橋', 'Banqiao', 25.0133, 121.4623, ['Y', 'TRA', 'HSR']],
  ['BL08', '新埔', 'Xinpu', 25.0235, 121.4684, []],
  ['BL09', '江子翠', 'Jiangzicui', 25.0300, 121.4724, []],
  ['BL10', '龍山寺', 'Longshan Temple', 25.0353, 121.4998, []],
  ['BL11', '西門', 'Ximen', 25.0420, 121.5082, ['G']],
  ['BL12', '台北車站', 'Taipei Main Station', 25.0463, 121.5175, ['R', 'TRA', 'HSR', 'A']],
  ['BL13', '善導寺', 'Shandao Temple', 25.0449, 121.5234, []],
  ['BL14', '忠孝新生', 'Zhongxiao Xinsheng', 25.0423, 121.5329, ['O']],
  ['BL15', '忠孝復興', 'Zhongxiao Fuxing', 25.0416, 121.5437, ['BR']],
  ['BL16', '忠孝敦化', 'Zhongxiao Dunhua', 25.0415, 121.5513, []],
  ['BL17', '國父紀念館', 'S.Y.S. Memorial Hall', 25.0413, 121.5578, []],
  ['BL18', '市政府', 'Taipei City Hall', 25.0411, 121.5652, []],
  ['BL19', '永春', 'Yongchun', 25.0408, 121.5761, []],
  ['BL20', '後山埤', 'Houshanpi', 25.0448, 121.5826, []],
  ['BL21', '昆陽', 'Kunyang', 25.0505, 121.5932, []],
  ['BL22', '南港', 'Nangang', 25.0521, 121.6066, ['TRA', 'HSR']],
  ['BL23', '南港展覽館', 'Taipei Nangang Exhibition Center', 25.0553, 121.6175, ['BR']],
].map(([code, zh, en, lat, lon, transfers], i) => ({ i, code, zh, en, lat, lon, transfers }));

// 各站外觀，對照實景影片整理。
// wall 軌道側牆板色、alt 第二色、pat 牆面樣式、ceil 天花板樣式與色、col 柱型與色、floor 地坪色
// full 全高式月台門、atrium 挑高中庭
const LOOK = {
  BL01: { wall: '#8f9599', ceil: ['linear', '#6d7376'], col: ['square', '#aeb3b5'], floor: '#97928d', full: 1 },
  BL02: { wall: '#8d8074', ceil: ['gloss', '#b9bdbf'], col: ['steel', '#c3c8ca'], floor: '#c4bdb0' },
  BL03: { wall: '#cfc6b0', ceil: ['panel', '#c9b891'], col: ['square', '#d6d2c6'], floor: '#cfcac0' },
  BL04: { wall: '#e2e5e0', alt: '#7fabc2', pat: 'check', ceil: ['panel', '#c9ced0'], col: ['square', '#e4e6e2'], floor: '#cfc9bd' },
  BL05: { wall: '#cdc7b6', ceil: ['panel', '#d5d2c8'], col: ['square', '#d9d6cc'], floor: '#cdc6b9' },
  BL06: { wall: '#d9ccab', alt: '#3a6ea5', pat: 'stripe', ceil: ['linear', '#8d9294'], col: ['square', '#d8d2c2'], floor: '#c9c1b2' },
  BL07: { wall: '#dfcaa6', ceil: ['grid', '#cdbf9f'], col: ['round', '#e2cfae'], floor: '#bcb6ac', rings: 1 }, // 依月台照片
  BL08: { wall: '#8b7f76', ceil: ['tri', '#d9e2e8'], col: ['square', '#cfc9b4'], floor: '#cbc4b8' },
  BL09: { wall: '#d9dbd8', ceil: ['linear', '#aeb4b7'], col: ['none', '#ccc'], floor: '#d2cec4', atrium: 1 },
  BL10: { wall: '#5f4e44', ceil: ['coffer', '#ddd9cf'], col: ['square', '#e6e3da'], floor: '#c3b9ab' },
  BL11: { wall: '#a87c56', ceil: ['panel', '#c9c6bd'], col: ['round', '#ebe4d2'], floor: '#bdb5a8' },
  BL12: { wall: '#8d9296', ceil: ['panel', '#8a8782'], col: ['steel', '#9da2a5'], floor: '#a39c91' },
  BL13: { wall: '#bab4a5', alt: '#2f4386', pat: 'stripe', ceil: ['panel', '#6e6a64'], col: ['round', '#c9ccce'], floor: '#cfcbc3' },
  BL14: { wall: '#8d8985', ceil: ['panel', '#a59f97'], col: ['square', '#c9c5bd'], floor: '#c5b3a6' },
  BL15: { wall: '#72685f', ceil: ['grid', '#c9b99c'], col: ['round', '#eeebe3'], floor: '#d0bfa9' },
  BL16: { wall: '#aaa59b', alt: '#667077', pat: 'check', ceil: ['linear', '#777d80'], col: ['steel', '#b9bec0'], floor: '#cfcabf' },
  BL17: { wall: '#626a68', ceil: ['panel', '#8d8b88'], col: ['square', '#b9bcbb'], floor: '#bcb5ab' },
  BL18: { wall: '#c98f22', ceil: ['gloss', '#b4b9bc'], col: ['steel', '#c6cacb'], floor: '#b9b8b4', atrium: 1 },
  BL19: { wall: '#2f6e45', ceil: ['panel', '#cfcdc4'], col: ['square', '#d5d8d0'], floor: '#cbc3b5' },
  BL20: { wall: '#2b6f6e', ceil: ['panel', '#d6d3c9'], col: ['square', '#58b5ab'], floor: '#d0c8ba' },
  BL21: { wall: '#b9a69c', ceil: ['linear', '#7b8082'], col: ['square', '#ebe9e4'], floor: '#cfcbc4' },
  BL22: { wall: '#1b2f63', pat: 'mural', ceil: ['grid', '#a9b0b6'], col: ['steel', '#a9b6c2'], floor: '#dcd6c8' },
  BL23: { wall: '#ccdadb', ceil: ['linear', '#b4bcbd'], col: ['square', '#c5dbe0'], floor: '#c9c6c0', full: 1 },
};
for (const s of STATIONS) s.look = LOOK[s.code];

export const LINE_COLOR = '#0070bd';
export const TRACK_X = 6.7;        // 軌道中心與路線中心距離
export const CAR_LEN = 23.5;
export const CARS = 6;
export const TRAIN_LEN = CAR_LEN * CARS;
export const DOOR_PITCH = CAR_LEN / 4;
export const DOOR_Z = [-1.5, -0.5, 0.5, 1.5].map(k => k * DOOR_PITCH);
export const FLOOR_Y = 1.1;
export const STATION_HALF = 80;    // 車站箱體半長

// 北捷依里程計費的級距
export function fare(km) {
  const t = [[5, 20], [8, 25], [11, 30], [14, 35], [17, 40], [20, 45], [23, 50], [27, 55], [31, 60]];
  for (const [k, f] of t) if (km <= k) return f;
  return 65;
}
export const terminal = dir => STATIONS[dir > 0 ? STATIONS.length - 1 : 0];

// 出口編號、通往地點，依位於車站的哪一端分組：lo 為頂埔方向端，hi 為南港展覽館方向端。
// el 表示設有電梯。est 表示編號正確，但位於哪一端是推定。府中查無資料，不標編號。
const X = (...a) => a.map(([no, zh, el]) => ({ no: String(no), zh: zh || '', el: !!el }));
const EXITS = {
  BL01: { lo: X([1, '頂埔街', 1], [2, '永福岩祖師廟']), hi: X([3, '大暖路', 1], [4, '三民路', 1]) },
  BL02: { lo: X([1, '中央路三段', 1], [2, '承天路', 1]), hi: X([3, '金城路一段'], [4, '中華路二段']) },
  BL03: { lo: X([1, '和平路', 1], [2, '和平路']), hi: X([3, '金城路二段']) },
  BL04: { lo: X([1, '樂利國小']), hi: X([2, '新北高工', 1], [3, '裕民路']) },
  BL05: { lo: X([1, '南雅南路'], [2, '中央路一段']), hi: X([3, '亞東醫院', 1]) },
  BL06: { lo: X([1, '館前西路', 1]), hi: X([2, '府中路'], [3, '府中路']) },
  BL07: { lo: X([1, '文化路'], [2, '板橋公車站']), hi: X([3, '站前廣場', 1], ['3A', '新北市政府']), est: 1 },
  BL08: { lo: X([1, '板橋文化路郵局'], [2, '中英醫院'], [3, '莊敬公園']), hi: X([4, '三猿廣場', 1], [5, '光武街', 1]) },
  BL09: { lo: X([1, '華江市場'], [2, '板橋農村公園'], [6, '江翠國小']), hi: X([3, '新北市議會', 1], [4, '松柏街'], [5, '文聖街']) },
  BL10: { lo: X([1, '龍山寺', 1], [2, '臺鐵萬華車站', 1]), hi: X([3, '康定路']) },
  BL11: { lo: X([1, '西門紅樓'], [6, '西門町', 1]), hi: X([2, '國軍英雄館'], [3, '寶慶路'], [4, '衡陽路', 1], [5, '中山堂']) },
  BL12: { lo: X(['M4', '忠孝西路', 1], ['M5', '忠孝西路'], ['M6', '忠孝西路', 1]), hi: X(['M3', '忠孝西路'], ['M7', '忠孝西路'], ['M8', '公園路', 1]) },
  BL13: { lo: X([1, '內政部警政署'], [2, '台北喜來登大飯店'], [3, '成功高中', 1]), hi: X([4, '青島社區'], [5], [6, '善導寺']) },
  BL14: { lo: X([1, '忠孝國小'], [2, '忠孝公園', 1], [5, '新生南路'], [6, '臺北衛理堂']), hi: X([3, '忠孝東路三段', 1], [4, '臺北科技大學'], [7, '證券期貨大樓']) },
  BL15: { lo: X([1, '忠孝東路三段'], [2, 'SOGO 復興館', 1]), hi: X([3, '忠孝東路四段'], [4, 'SOGO 忠孝館'], [5, '復興南路一段']) },
  BL16: { lo: X([5, '光啟社'], [6, '安和路一段'], [7, '光武市場'], [8, '敦化南路一段']), hi: X([1, '忠孝東路四段'], [2, '統領廣場', 1], [3, '明曜百貨'], [4, '彰化銀行']) },
  BL17: { lo: X([1, '台北秀傳醫院'], [2, '觀光署']), hi: X([3, '光復國小'], [4, '國父紀念館', 1], [5, '臺北大巨蛋', 1]) },
  BL18: { lo: X([1, '松山高中'], [2, '市府轉運站', 1]), hi: X([3, '信義商圈'], [4, '兒福中心']) },
  BL19: { lo: X([1, '松信路'], [2, '松山工農']), hi: X([3, '忠孝東路五段'], [4, '虎林街'], [5, '富台國宅', 1]) },
  BL20: { lo: X([1, '五分埔商圈'], [2, '玉成公園']), hi: X([3, '忠孝醫院', 1], [4, '永吉路']) },
  BL21: { lo: X([1, '陸軍後勤指揮部'], [4, '昆陽街', 1]), hi: X([2, '忠孝東路六段'], [3, '南港高中']) },
  BL22: { lo: X([1, '忠孝東路七段'], [2, '國家文官學院', 1]), hi: X(['1A', '臺鐵南港車站'], ['2A', '臺鐵南港車站']) },
  BL23: { lo: X([5, '南汐公園', 1], [6, '南港路一段'], [7, '誠正國中']), hi: X([1, '南港展覽館1館', 1], [2, '南港展覽館2館'], ['2A', '南港展覽館2館', 1], [3, '南港路一段'], [4, '經貿一路']), est: 1 },
};
for (const s of STATIONS) s.exits = EXITS[s.code];
// 月台編號 [往南港展覽館, 往頂埔]；方向對應待北捷確認
STATIONS[11].plat = [3, 4]; STATIONS[10].plat = [1, 3];
