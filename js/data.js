// 板南線車站資料。座標為近似值（公尺級誤差），用來產生路線形狀與站距。
const T = {
  R: { zh: '淡水信義線', en: 'Tamsui-Xinyi Line', color: '#e3002c' },
  G: { zh: '松山新店線', en: 'Songshan-Xindian Line', color: '#008659' },
  O: { zh: '中和新蘆線', en: 'Zhonghe-Xinlu Line', color: '#f8b61c' },
  BR: { zh: '文湖線', en: 'Wenhu Line', color: '#c48c31' },
  Y: { zh: '環狀線', en: 'Circular Line', color: '#fedb00' },
  TRA: { zh: '臺鐵', en: 'Taiwan Railway', color: '#1c3f94' },
  HSR: { zh: '高鐵', en: 'High Speed Rail', color: '#ca4f0f' },
  A: { zh: '機場捷運', en: 'Taoyuan Airport MRT', color: '#8246af' },
};
export const TRANSFERS = T;
// [代碼, 中文, 英文, 緯度, 經度, 轉乘, 主題色, 牆面樣式]
export const STATIONS = [
  ['BL01', '頂埔', 'Dingpu', 24.9601, 121.4205, [], '#7fa7b8', 'panel'],
  ['BL02', '永寧', 'Yongning', 24.9668, 121.4361, [], '#8fb08a', 'panel'],
  ['BL03', '土城', 'Tucheng', 24.9732, 121.4443, [], '#c9a46a', 'panel'],
  ['BL04', '海山', 'Haishan', 24.9853, 121.4487, [], '#6f9fc0', 'panel'],
  ['BL05', '亞東醫院', 'Far Eastern Hospital', 24.9982, 121.4525, [], '#9bb7a4', 'panel'],
  ['BL06', '府中', 'Fuzhong', 25.0084, 121.4593, [], '#b98f7a', 'tile'],
  ['BL07', '板橋', 'Banqiao', 25.0133, 121.4623, ['Y', 'TRA', 'HSR'], '#7d93b5', 'panel'],
  ['BL08', '新埔', 'Xinpu', 25.0235, 121.4684, [], '#c08f94', 'tile'],
  ['BL09', '江子翠', 'Jiangzicui', 25.0300, 121.4724, [], '#5fa39a', 'tile'],
  ['BL10', '龍山寺', 'Longshan Temple', 25.0353, 121.4998, [], '#a63d32', 'temple'],
  ['BL11', '西門', 'Ximen', 25.0420, 121.5082, ['G'], '#b0725f', 'tile'],
  ['BL12', '台北車站', 'Taipei Main Station', 25.0463, 121.5175, ['R', 'TRA', 'HSR', 'A'], '#8d99a6', 'tile'],
  ['BL13', '善導寺', 'Shandao Temple', 25.0449, 121.5234, [], '#b59a6b', 'tile'],
  ['BL14', '忠孝新生', 'Zhongxiao Xinsheng', 25.0423, 121.5329, ['O'], '#7aa0a8', 'tile'],
  ['BL15', '忠孝復興', 'Zhongxiao Fuxing', 25.0416, 121.5437, ['BR'], '#a88a70', 'tile'],
  ['BL16', '忠孝敦化', 'Zhongxiao Dunhua', 25.0415, 121.5513, [], '#9a8fb0', 'tile'],
  ['BL17', '國父紀念館', 'S.Y.S. Memorial Hall', 25.0413, 121.5578, [], '#c4a24a', 'tile'],
  ['BL18', '市政府', 'Taipei City Hall', 25.0411, 121.5652, [], '#7f9ab3', 'panel'],
  ['BL19', '永春', 'Yongchun', 25.0408, 121.5761, [], '#88ab8f', 'tile'],
  ['BL20', '後山埤', 'Houshanpi', 25.0448, 121.5826, [], '#8a9c6a', 'tile'],
  ['BL21', '昆陽', 'Kunyang', 25.0505, 121.5932, [], '#b38f9f', 'panel'],
  ['BL22', '南港', 'Nangang', 25.0521, 121.6066, ['TRA', 'HSR'], '#d0915a', 'mural'],
  ['BL23', '南港展覽館', 'Taipei Nangang Exhibition Center', 25.0553, 121.6175, ['BR'], '#6c9fc4', 'panel'],
].map(([code, zh, en, lat, lon, transfers, theme, wall], i) => ({ i, code, zh, en, lat, lon, transfers, theme, wall }));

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
