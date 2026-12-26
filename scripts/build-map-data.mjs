import fs from 'node:fs';
import path from 'node:path';
import * as topojson from 'topojson-client';
import { geoMercator, geoPath } from 'd3-geo';

const TOPO_PATH = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/bdc8e527-bb96-4330-b308-4ef06deb5802/scratch/muni-2018-topo.json';
const OUT_PATH = path.resolve(process.cwd(), 'src/data/koreaMapPaths.json');

const topo = JSON.parse(fs.readFileSync(TOPO_PATH, 'utf8'));
const objKey = Object.keys(topo.objects)[0];
const allGeoms = topo.objects[objKey].geometries;

// Province metadata (Latest 2024~2026 South Korea administrative divisions)
const PROVINCES = [
  { id: 'seoul', code: '11', name: '서울특별시', shortName: '서울', macro: '수도권', color: '#FF8A80' },
  { id: 'busan', code: '21', name: '부산광역시', shortName: '부산', macro: '경상권', color: '#80D8FF' },
  { id: 'daegu', code: '22', name: '대구광역시', shortName: '대구', macro: '경상권', color: '#FFD180' },
  { id: 'incheon', code: '23', name: '인천광역시', shortName: '인천', macro: '수도권', color: '#82B1FF' },
  { id: 'gwangju', code: '24', name: '광주광역시', shortName: '광주', macro: '전라권', color: '#B9F6CA' },
  { id: 'daejeon', code: '25', name: '대전광역시', shortName: '대전', macro: '충청권', color: '#EA80FC' },
  { id: 'ulsan', code: '26', name: '울산광역시', shortName: '울산', macro: '경상권', color: '#84FFFF' },
  { id: 'sejong', code: '29', name: '세종특별자치시', shortName: '세종', macro: '충청권', color: '#FF9E80' },
  { id: 'gyeonggi', code: '31', name: '경기도', shortName: '경기', macro: '수도권', color: '#FFE57F' },
  { id: 'gangwon', code: '32', name: '강원특별자치도', shortName: '강원', macro: '강원권', color: '#CCFF90' },
  { id: 'chungbuk', code: '33', name: '충청북도', shortName: '충북', macro: '충청권', color: '#CFD8DC' },
  { id: 'chungnam', code: '34', name: '충청남도', shortName: '충남', macro: '충청권', color: '#F8BBD0' },
  { id: 'jeonbuk', code: '35', name: '전북특별자치도', shortName: '전북', macro: '전라권', color: '#D1C4E9' },
  { id: 'jeonnam', code: '36', name: '전라남도', shortName: '전남', macro: '전라권', color: '#A7FFEB' },
  { id: 'gyeongbuk', code: '37', name: '경상북도', shortName: '경북', macro: '경상권', color: '#FFCCBC' },
  { id: 'gyeongnam', code: '38', name: '경상남도', shortName: '경남', macro: '경상권', color: '#B3E5FC' },
  { id: 'jeju', code: '39', name: '제주특별자치도', shortName: '제주', macro: '제주권', color: '#FFAB91' },
];

const codeToProv = Object.fromEntries(PROVINCES.map((p) => [p.code, p]));

// Determine latest province for each geometry (Gunwi 37310 moved from Gyeongbuk to Daegu in July 2023)
function getLatestProvinceCode(geom) {
  const code = geom.properties.code;
  if (code === '37310') return '22'; // 군위군 -> 대구광역시
  return code.slice(0, 2);
}

// Determine grouped city/county key for detailed map
function getRegionGroup(geom) {
  const code = geom.properties.code;
  const rawName = geom.properties.name;
  const provCode = getLatestProvinceCode(geom);
  const prov = codeToProv[provCode];

  // Metropolitan cities: merge districts into city body, except Ganghwa (in Incheon) and Gunwi (in Daegu)
  if (provCode === '11') return { key: 'seoul-main', name: '서울', fullName: '서울특별시', provId: 'seoul' };
  if (provCode === '21') return { key: 'busan-main', name: '부산', fullName: '부산광역시', provId: 'busan' };
  if (provCode === '24') return { key: 'gwangju-main', name: '광주', fullName: '광주광역시', provId: 'gwangju' };
  if (provCode === '25') return { key: 'daejeon-main', name: '대전', fullName: '대전광역시', provId: 'daejeon' };
  if (provCode === '26') return { key: 'ulsan-main', name: '울산', fullName: '울산광역시', provId: 'ulsan' };
  if (provCode === '29') return { key: 'sejong-main', name: '세종', fullName: '세종특별자치시', provId: 'sejong' };

  if (provCode === '22') {
    if (code === '37310') {
      return { key: 'daegu-gunwi', name: '군위', fullName: '대구 군위군', provId: 'daegu' };
    }
    return { key: 'daegu-main', name: '대구', fullName: '대구광역시', provId: 'daegu' };
  }

  if (provCode === '23') {
    if (code === '23310') {
      return { key: 'incheon-ganghwa', name: '강화', fullName: '인천 강화군', provId: 'incheon' };
    }
    return { key: 'incheon-main', name: '인천', fullName: '인천광역시', provId: 'incheon' };
  }

  // Cities with non-autonomous districts (e.g., 수원시장안구 -> 수원시)
  let baseName = rawName;
  const siMatch = rawName.match(/^(.+시).+구$/);
  if (siMatch) {
    baseName = siMatch[1];
  }

  const shortName = baseName.replace(/(시|군)$/, '');
  const key = `${prov.id}-${shortName}`;
  return {
    key,
    name: shortName,
    fullName: baseName,
    provId: prov.id,
  };
}

// Round SVG path numbers to 1 decimal place to save bundle size
function roundPath(d) {
  if (!d) return '';
  return d.replace(/-?\d+\.\d+/g, (n) => {
    const val = parseFloat(n);
    return Number.isInteger(val) ? String(val) : val.toFixed(1);
  });
}

// Group geometries by province and by region
const provGroups = new Map();
const regionGroups = new Map();

for (const geom of allGeoms) {
  const provCode = getLatestProvinceCode(geom);
  const prov = codeToProv[provCode];
  if (!provGroups.has(prov.id)) provGroups.set(prov.id, []);
  provGroups.get(prov.id).push(geom);

  const rg = getRegionGroup(geom);
  if (!regionGroups.has(rg.key)) {
    regionGroups.set(rg.key, { meta: rg, geoms: [] });
  }
  regionGroups.get(rg.key).geoms.push(geom);
}

// Build mainland FeatureCollection (excluding Jeju for main projection fit)
const mainlandGeoms = allGeoms.filter((g) => getLatestProvinceCode(g) !== '39');
const mainlandGeo = topojson.merge(topo, mainlandGeoms);

// SVG canvas: 800 x 960
const WIDTH = 800;
const HEIGHT = 960;

// Fit mainland to main area (leaving space on bottom-right for Jeju inset and right for Ulleungdo)
const mainProjection = geoMercator().fitExtent(
  [
    [35, 30],
    [765, 920],
  ],
  mainlandGeo
);
const mainPathGen = geoPath(mainProjection);

// Fit Jeju into bottom-right inset box: x: 560..760, y: 790..925
const jejuGeoms = provGroups.get('jeju');
const jejuMerged = topojson.merge(topo, jejuGeoms);
const jejuProjection = geoMercator().fitExtent(
  [
    [575, 805],
    [745, 910],
  ],
  jejuMerged
);
const jejuPathGen = geoPath(jejuProjection);

function getPathAndMetrics(geojson, isJeju) {
  const gen = isJeju ? jejuPathGen : mainPathGen;
  const d = roundPath(gen(geojson));
  const [[x0, y0], [x1, y1]] = gen.bounds(geojson);
  const [cx, cy] = gen.centroid(geojson);
  return {
    d,
    cx: Number(cx.toFixed(1)),
    cy: Number(cy.toFixed(1)),
    bbox: [
      Number(x0.toFixed(1)),
      Number(y0.toFixed(1)),
      Number(x1.toFixed(1)),
      Number(y1.toFixed(1)),
    ],
  };
}

// Generate province paths
const provincesOut = PROVINCES.map((prov) => {
  const geoms = provGroups.get(prov.id) || [];
  const merged = topojson.merge(topo, geoms);
  const metrics = getPathAndMetrics(merged, prov.id === 'jeju');
  return {
    id: prov.id,
    name: prov.name,
    shortName: prov.shortName,
    macro: prov.macro,
    color: prov.color,
    ...metrics,
  };
});

// Check for duplicate region names across provinces (e.g., 고성)
const nameCounts = {};
for (const { meta } of regionGroups.values()) {
  nameCounts[meta.name] = (nameCounts[meta.name] || 0) + 1;
}

// Generate detailed region paths
const regionsOut = [];
for (const [key, { meta, geoms }] of regionGroups.entries()) {
  const merged = topojson.merge(topo, geoms);
  const isJeju = meta.provId === 'jeju';
  const metrics = getPathAndMetrics(merged, isJeju);
  const prov = PROVINCES.find((p) => p.id === meta.provId);
  const isDuplicateName = nameCounts[meta.name] > 1;
  regionsOut.push({
    id: key,
    name: meta.name,
    fullName: meta.fullName,
    displayName: isDuplicateName
      ? prov.shortName === meta.name
        ? meta.fullName
        : `${prov.shortName} ${meta.name}`
      : meta.name,
    provinceId: meta.provId,
    provinceName: prov.name,
    provinceShort: prov.shortName,
    macro: prov.macro,
    isJejuInset: isJeju,
    ...metrics,
  });
}

// Compute Capital Area (Seoul + Incheon + Gyeonggi) bounding box for zoom inset
const capitalProvs = provincesOut.filter((p) => ['seoul', 'incheon', 'gyeonggi'].includes(p.id));
const capitalBbox = [
  Math.min(...capitalProvs.map((p) => p.bbox[0])),
  Math.min(...capitalProvs.map((p) => p.bbox[1])),
  Math.max(...capitalProvs.map((p) => p.bbox[2])),
  Math.max(...capitalProvs.map((p) => p.bbox[3])),
];

const output = {
  viewBox: { width: WIDTH, height: HEIGHT },
  jejuInsetBox: { x: 555, y: 785, width: 210, height: 145 },
  capitalBbox,
  provinces: provincesOut,
  regions: regionsOut,
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(output));

console.log(`Generated ${provincesOut.length} provinces and ${regionsOut.length} regions.`);
console.log('Duplicate short names handled:', Object.entries(nameCounts).filter(([, c]) => c > 1));
console.log('Daegu regions:', regionsOut.filter((r) => r.provinceId === 'daegu').map((r) => r.fullName));
console.log('File size:', (fs.statSync(OUT_PATH).size / 1024).toFixed(1), 'KB');
