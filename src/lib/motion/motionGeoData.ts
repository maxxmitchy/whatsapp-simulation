// Local, zero-cost, offline geographical polygon geometry for Motion Studio
// 2D editorial vector maps and 3D Three.js terrain / globe scenes.
// Simplified Natural-Earth-style lon/lat polylines (public domain geometry).

export interface GeoPolygon {
  code: string;
  name: string;
  rings: Array<Array<[number, number]>>; // [lon, lat]
  centroid: [number, number];
}

export interface GeoViewportBounds {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

export type GeoRegionKey =
  | 'taiwan-strait'
  | 'pacific-corridor'
  | 'north-america-pnw'
  | 'world'
  | 'africa'
  | 'west-africa'
  | 'europe'
  | 'americas'
  | 'middle-east'
  | 'south-asia';

export const REGION_BOUNDS: Record<GeoRegionKey, GeoViewportBounds> = {
  'taiwan-strait': { minLon: 112.5, maxLon: 127.5, minLat: 19.8, maxLat: 28.8 },
  'pacific-corridor': { minLon: 100, maxLon: 158, minLat: 5, maxLat: 50 },
  'north-america-pnw': { minLon: -127, maxLon: -110, minLat: 41, maxLat: 52 },
  world: { minLon: -170, maxLon: 175, minLat: -58, maxLat: 74 },
  africa: { minLon: -22, maxLon: 54, minLat: -38, maxLat: 39 },
  'west-africa': { minLon: -18, maxLon: 18, minLat: 1, maxLat: 22 },
  europe: { minLon: -13, maxLon: 44, minLat: 34, maxLat: 68 },
  americas: { minLon: -135, maxLon: -32, minLat: -56, maxLat: 62 },
  'middle-east': { minLon: 24, maxLon: 66, minLat: 10, maxLat: 43 },
  'south-asia': { minLon: 60, maxLon: 102, minLat: 4, maxLat: 38 },
};

export const GEO_POLYGONS: Record<string, GeoPolygon> = {
  CN: {
    code: 'CN',
    name: 'China',
    centroid: [115.8, 25.4],
    rings: [
      [
        [103.5, 42.0], [111.5, 44.0], [120.0, 49.0], [131.5, 48.0], [134.8, 48.3],
        [130.5, 42.5], [124.2, 40.0], [121.6, 38.9], [119.8, 40.2], [117.8, 38.8],
        [122.6, 37.3], [119.5, 35.1], [121.8, 31.3], [121.2, 29.8], [120.7, 28.0],
        [119.7, 26.2], [119.2, 25.3], [118.2, 24.4], [116.8, 23.3], [114.2, 22.3],
        [111.3, 21.5], [109.7, 20.3], [108.1, 21.5], [105.0, 22.7], [101.2, 21.8],
        [98.2, 24.5], [97.4, 28.5], [88.0, 27.6], [79.0, 32.0], [74.5, 39.0],
        [82.0, 45.0], [92.0, 46.5], [103.5, 42.0],
      ],
    ],
  },
  TW: {
    code: 'TW',
    name: 'Taiwan',
    centroid: [120.95, 23.75],
    rings: [
      [
        [121.55, 25.29], [121.95, 25.08], [121.85, 24.6], [121.62, 24.02],
        [121.4, 23.22], [121.12, 22.72], [120.86, 22.02], [120.72, 21.9],
        [120.52, 22.34], [120.24, 22.66], [120.06, 23.16], [120.16, 23.78],
        [120.48, 24.3], [120.82, 24.75], [121.18, 25.12], [121.55, 25.29],
      ],
    ],
  },
  JP: {
    code: 'JP',
    name: 'Japan',
    centroid: [137.8, 36.2],
    rings: [
      [
        [130.1, 31.1], [131.6, 31.8], [131.8, 33.4], [134.8, 34.4], [137.1, 34.6],
        [139.9, 35.2], [140.9, 36.2], [141.9, 39.8], [141.4, 41.4], [140.2, 40.9],
        [139.6, 38.4], [136.8, 37.2], [134.2, 35.6], [131.0, 34.1], [129.6, 32.8],
        [130.1, 31.1],
      ],
      [
        [140.1, 41.8], [143.2, 42.1], [145.6, 43.4], [144.2, 44.5], [141.6, 45.4],
        [141.2, 43.3], [140.1, 41.8],
      ],
    ],
  },
  KR: {
    code: 'KR',
    name: 'South Korea',
    centroid: [127.8, 36.3],
    rings: [
      [
        [126.2, 34.4], [128.9, 35.1], [129.5, 36.0], [129.1, 38.4], [126.7, 37.9],
        [126.2, 36.6], [126.4, 35.2], [126.2, 34.4],
      ],
    ],
  },
  PH: {
    code: 'PH',
    name: 'Philippines',
    centroid: [121.8, 15.2],
    rings: [
      [
        [120.5, 18.5], [122.4, 18.3], [122.6, 16.0], [123.8, 13.4], [122.4, 13.5],
        [120.9, 14.2], [119.9, 15.6], [120.3, 17.5], [120.5, 18.5],
      ],
    ],
  },
  VN: {
    code: 'VN',
    name: 'Vietnam',
    centroid: [106.4, 16.2],
    rings: [
      [
        [105.0, 22.8], [108.0, 21.5], [106.8, 19.6], [108.2, 16.2], [109.3, 13.2],
        [108.4, 11.1], [105.0, 8.8], [104.4, 10.6], [106.4, 12.6], [107.0, 15.6],
        [104.2, 18.8], [102.6, 22.3], [105.0, 22.8],
      ],
    ],
  },
  // West & Pan-African countries for authentic regional storytelling
  NG: {
    code: 'NG',
    name: 'Nigeria',
    centroid: [8.0, 9.2],
    rings: [
      [
        [2.7, 6.4], [4.5, 6.4], [6.2, 4.3], [8.5, 4.6], [9.4, 6.2], [11.6, 7.1],
        [13.8, 10.6], [14.5, 13.0], [13.2, 13.8], [9.8, 13.2], [6.8, 13.8],
        [4.1, 13.7], [3.6, 11.8], [2.8, 9.1], [2.7, 6.4],
      ],
    ],
  },
  GH: {
    code: 'GH',
    name: 'Ghana',
    centroid: [-1.2, 7.8],
    rings: [
      [
        [-3.2, 5.1], [-0.2, 5.6], [1.2, 6.1], [0.5, 9.8], [-0.2, 11.1],
        [-2.8, 11.0], [-2.9, 8.2], [-3.2, 5.1],
      ],
    ],
  },
  CI: {
    code: 'CI',
    name: "Cote d'Ivoire",
    centroid: [-5.6, 7.6],
    rings: [
      [
        [-7.6, 4.4], [-3.2, 5.1], [-2.9, 9.6], [-5.5, 10.5], [-8.0, 10.2],
        [-8.5, 7.2], [-7.6, 4.4],
      ],
    ],
  },
  SN: {
    code: 'SN',
    name: 'Senegal',
    centroid: [-14.4, 14.5],
    rings: [
      [
        [-17.4, 14.7], [-16.1, 16.5], [-13.2, 16.0], [-11.4, 14.7], [-11.5, 12.4],
        [-16.7, 12.4], [-17.4, 14.7],
      ],
    ],
  },
  CM: {
    code: 'CM',
    name: 'Cameroon',
    centroid: [12.4, 5.8],
    rings: [
      [
        [8.5, 4.5], [9.8, 2.2], [15.8, 2.2], [14.8, 6.0], [15.2, 10.2],
        [14.5, 12.9], [13.6, 10.5], [11.6, 7.1], [9.4, 6.2], [8.5, 4.5],
      ],
    ],
  },
  NE: {
    code: 'NE',
    name: 'Niger',
    centroid: [9.2, 17.2],
    rings: [
      [
        [0.3, 14.5], [3.6, 13.7], [7.0, 13.8], [13.2, 13.8], [15.6, 14.2],
        [15.0, 20.5], [11.9, 23.4], [4.2, 19.2], [0.3, 14.5],
      ],
    ],
  },
  EG: {
    code: 'EG',
    name: 'Egypt',
    centroid: [30.2, 26.8],
    rings: [
      [
        [25.0, 31.5], [32.5, 31.3], [34.8, 29.5], [36.8, 22.0], [25.0, 22.0], [25.0, 31.5],
      ],
    ],
  },
  KE: {
    code: 'KE',
    name: 'Kenya',
    centroid: [37.9, 0.5],
    rings: [
      [
        [34.0, 4.4], [35.9, 4.6], [41.8, 3.9], [41.0, -1.6], [39.2, -4.6],
        [34.1, -1.0], [34.0, 4.4],
      ],
    ],
  },
  ET: {
    code: 'ET',
    name: 'Ethiopia',
    centroid: [39.6, 8.8],
    rings: [
      [
        [33.2, 7.5], [36.6, 14.3], [41.8, 12.4], [47.8, 8.0], [42.0, 4.0],
        [35.8, 4.6], [33.2, 7.5],
      ],
    ],
  },
  ZA: {
    code: 'ZA',
    name: 'South Africa',
    centroid: [24.8, -29.0],
    rings: [
      [
        [16.5, -28.6], [20.0, -24.8], [26.8, -22.2], [31.6, -22.4], [32.8, -26.8],
        [28.0, -33.0], [18.4, -34.4], [16.5, -28.6],
      ],
    ],
  },
  CD: {
    code: 'CD',
    name: 'DR Congo',
    centroid: [23.6, -2.8],
    rings: [
      [
        [12.4, -5.8], [16.2, -1.5], [19.4, 4.5], [29.8, 4.3], [30.6, -1.5],
        [29.5, -8.5], [27.5, -13.2], [21.8, -10.8], [16.8, -8.2], [12.4, -5.8],
      ],
    ],
  },
  // European countries
  UK: {
    code: 'UK',
    name: 'United Kingdom',
    centroid: [-2.2, 54.0],
    rings: [
      [
        [-5.5, 50.1], [1.6, 51.3], [1.7, 52.8], [-1.5, 55.6], [-2.1, 57.6],
        [-5.2, 58.6], [-5.8, 55.4], [-3.2, 53.3], [-5.2, 51.7], [-5.5, 50.1],
      ],
    ],
  },
  FR: {
    code: 'FR',
    name: 'France',
    centroid: [2.4, 46.6],
    rings: [
      [
        [-4.6, 48.4], [2.4, 51.0], [8.1, 48.9], [7.5, 43.8], [3.1, 42.5],
        [-1.7, 43.4], [-2.2, 47.2], [-4.6, 48.4],
      ],
    ],
  },
  DE: {
    code: 'DE',
    name: 'Germany',
    centroid: [10.4, 51.1],
    rings: [
      [
        [6.1, 51.8], [8.6, 54.9], [14.2, 53.9], [14.9, 51.0], [13.5, 48.5],
        [7.6, 47.6], [6.1, 51.8],
      ],
    ],
  },
  IT: {
    code: 'IT',
    name: 'Italy',
    centroid: [12.6, 42.6],
    rings: [
      [
        [7.1, 45.8], [13.8, 46.5], [14.1, 42.4], [18.4, 40.1], [15.8, 38.0],
        [13.4, 41.2], [8.8, 44.4], [7.1, 45.8],
      ],
    ],
  },
  ES: {
    code: 'ES',
    name: 'Spain',
    centroid: [-3.7, 40.2],
    rings: [
      [
        [-9.2, 43.4], [-1.7, 43.4], [3.2, 42.4], [0.4, 38.6], [-5.6, 36.0],
        [-7.4, 37.2], [-6.8, 41.8], [-9.2, 43.4],
      ],
    ],
  },
  CH: {
    code: 'CH',
    name: 'Switzerland',
    centroid: [8.2, 46.8],
    rings: [
      [
        [6.0, 46.2], [7.6, 47.6], [10.4, 47.0], [10.1, 46.1], [8.4, 46.0], [6.0, 46.2],
      ],
    ],
  },
  // Middle East & South Asia
  TR: {
    code: 'TR',
    name: 'Turkey',
    centroid: [35.2, 39.0],
    rings: [
      [
        [26.2, 41.2], [36.0, 42.0], [44.6, 39.8], [43.5, 37.2], [35.8, 36.2],
        [27.2, 37.0], [26.2, 41.2],
      ],
    ],
  },
  SA_ME: {
    code: 'SA_ME',
    name: 'Saudi Arabia',
    centroid: [45.0, 24.0],
    rings: [
      [
        [34.8, 29.2], [39.0, 32.0], [48.2, 29.0], [51.5, 24.0], [55.2, 22.5],
        [52.0, 19.0], [43.0, 16.5], [39.0, 21.5], [34.8, 29.2],
      ],
    ],
  },
  IN: {
    code: 'IN',
    name: 'India',
    centroid: [79.0, 22.0],
    rings: [
      [
        [68.4, 23.8], [73.5, 32.2], [78.6, 34.8], [88.5, 27.2], [95.0, 28.0],
        [92.8, 22.2], [86.8, 20.5], [80.2, 13.0], [77.5, 8.1], [73.2, 16.0],
        [68.4, 23.8],
      ],
    ],
  },
  // Americas countries
  US: {
    code: 'US',
    name: 'United States',
    centroid: [-98.5, 39.5],
    rings: [
      [
        [-124.6, 48.4], [-95.0, 49.0], [-83.0, 46.2], [-67.0, 45.0], [-74.0, 40.5],
        [-80.2, 25.8], [-82.5, 29.5], [-97.2, 26.0], [-104.5, 30.2], [-117.1, 32.6],
        [-124.2, 40.5], [-124.6, 48.4],
      ],
    ],
  },
  BR: {
    code: 'BR',
    name: 'Brazil',
    centroid: [-52.0, -11.0],
    rings: [
      [
        [-70.0, 2.0], [-60.0, 4.5], [-49.0, 1.0], [-35.0, -6.5], [-38.5, -14.5],
        [-43.0, -23.0], [-53.5, -33.6], [-58.0, -22.0], [-66.0, -10.0], [-73.5, -7.0],
        [-70.0, 2.0],
      ],
    ],
  },
  // Maryland scaled comparison outline positioned near Taiwan Strait for Reference A comparison
  MD_COMPARE: {
    code: 'MD_COMPARE',
    name: 'Maryland (Scale Ref)',
    centroid: [120.95, 23.7],
    rings: [
      [
        [119.65, 24.42], [122.12, 24.42], [122.3, 23.58], [121.8, 23.48],
        [121.48, 23.82], [121.15, 23.35], [120.68, 23.45], [120.32, 23.9],
        [119.72, 23.88], [119.65, 24.42],
      ],
    ],
  },
  // Simplified global landmasses for 3D Globe & World views
  NA: {
    code: 'NA',
    name: 'North America',
    centroid: [-102, 44],
    rings: [
      [
        [-164, 65], [-140, 70], [-110, 68], [-82, 62], [-64, 46], [-74, 40],
        [-81, 25], [-90, 29], [-97, 26], [-87, 15], [-79, 9], [-85, 11],
        [-105, 20], [-117, 32], [-124, 48], [-145, 60], [-164, 65],
      ],
    ],
  },
  SA: {
    code: 'SA',
    name: 'South America',
    centroid: [-60, -15],
    rings: [
      [
        [-78, 9], [-62, 10], [-48, 0], [-35, -8], [-42, -23], [-56, -36],
        [-68, -54], [-74, -46], [-71, -18], [-81, -4], [-78, 9],
      ],
    ],
  },
  EU: {
    code: 'EU',
    name: 'Europe',
    centroid: [14, 50],
    rings: [
      [
        [-9, 37], [4, 43], [14, 40], [26, 40], [38, 47], [44, 60], [28, 70],
        [10, 63], [4, 52], [-5, 48], [-9, 37],
      ],
    ],
  },
  AF: {
    code: 'AF',
    name: 'Africa',
    centroid: [20, 4],
    rings: [
      [
        [-16, 15], [-6, 35], [11, 37], [32, 31], [43, 12], [50, 10], [40, -10],
        [33, -26], [20, -35], [12, -16], [8, 4], [-10, 5], [-16, 15],
      ],
    ],
  },
  AS: {
    code: 'AS',
    name: 'Asia',
    centroid: [92, 42],
    rings: [
      [
        [36, 36], [56, 25], [68, 24], [78, 8], [92, 22], [102, 10], [108, 21],
        [121, 31], [130, 43], [142, 55], [166, 65], [130, 72], [75, 70],
        [52, 60], [42, 44], [36, 36],
      ],
    ],
  },
  AU: {
    code: 'AU',
    name: 'Australia',
    centroid: [134, -25],
    rings: [
      [
        [114, -22], [130, -12], [143, -11], [153, -28], [146, -38],
        [130, -32], [115, -34], [114, -22],
      ],
    ],
  },
};

export function resolveMapBounds(
  region: GeoRegionKey,
  centerLon?: number,
  centerLat?: number,
  zoom?: number,
): GeoViewportBounds {
  const base = REGION_BOUNDS[region] ?? REGION_BOUNDS.world;
  if (centerLon === undefined && centerLat === undefined && (!zoom || zoom <= 1.02)) {
    return base;
  }
  const z = Math.max(0.6, Math.min(5, zoom ?? 1));
  const halfLon = ((base.maxLon - base.minLon) * 0.5) / z;
  const halfLat = ((base.maxLat - base.minLat) * 0.5) / z;
  const cx = centerLon ?? (base.minLon + base.maxLon) * 0.5;
  const cy = centerLat ?? (base.minLat + base.maxLat) * 0.5;
  return {
    minLon: cx - halfLon,
    maxLon: cx + halfLon,
    minLat: cy - halfLat,
    maxLat: cy + halfLat,
  };
}

export function projectLonLatToBox(
  lon: number,
  lat: number,
  bounds: GeoViewportBounds,
  width: number,
  height: number,
): { x: number; y: number } {
  const nx = (lon - bounds.minLon) / Math.max(0.0001, bounds.maxLon - bounds.minLon);
  const ny = 1 - (lat - bounds.minLat) / Math.max(0.0001, bounds.maxLat - bounds.minLat);
  return {
    x: nx * width,
    y: ny * height,
  };
}

export function lonLatToSphereCoords(
  lon: number,
  lat: number,
  radius: number,
): [number, number, number] {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return [x, y, z];
}

export function getRegionPolygons(region: GeoRegionKey): GeoPolygon[] {
  switch (region) {
    case 'taiwan-strait':
      return [GEO_POLYGONS.CN, GEO_POLYGONS.TW, GEO_POLYGONS.PH];
    case 'pacific-corridor':
      return [GEO_POLYGONS.CN, GEO_POLYGONS.TW, GEO_POLYGONS.JP, GEO_POLYGONS.KR, GEO_POLYGONS.PH, GEO_POLYGONS.VN];
    case 'west-africa':
      return [GEO_POLYGONS.AF, GEO_POLYGONS.SN, GEO_POLYGONS.CI, GEO_POLYGONS.GH, GEO_POLYGONS.NE, GEO_POLYGONS.NG, GEO_POLYGONS.CM];
    case 'africa':
      return [GEO_POLYGONS.AF, GEO_POLYGONS.EG, GEO_POLYGONS.NG, GEO_POLYGONS.GH, GEO_POLYGONS.ET, GEO_POLYGONS.KE, GEO_POLYGONS.CD, GEO_POLYGONS.ZA, GEO_POLYGONS.CM];
    case 'europe':
      return [GEO_POLYGONS.EU, GEO_POLYGONS.UK, GEO_POLYGONS.FR, GEO_POLYGONS.DE, GEO_POLYGONS.ES, GEO_POLYGONS.IT, GEO_POLYGONS.CH];
    case 'americas':
      return [GEO_POLYGONS.NA, GEO_POLYGONS.SA, GEO_POLYGONS.US, GEO_POLYGONS.BR];
    case 'middle-east':
      return [GEO_POLYGONS.AS, GEO_POLYGONS.AF, GEO_POLYGONS.TR, GEO_POLYGONS.EG, GEO_POLYGONS.SA_ME];
    case 'south-asia':
      return [GEO_POLYGONS.AS, GEO_POLYGONS.IN, GEO_POLYGONS.CN];
    case 'world':
    default:
      return [GEO_POLYGONS.NA, GEO_POLYGONS.SA, GEO_POLYGONS.EU, GEO_POLYGONS.AF, GEO_POLYGONS.AS, GEO_POLYGONS.AU, GEO_POLYGONS.JP, GEO_POLYGONS.TW];
  }
}
