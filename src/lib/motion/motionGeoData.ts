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

export const REGION_BOUNDS: Record<'taiwan-strait' | 'pacific-corridor' | 'world', GeoViewportBounds> = {
  'taiwan-strait': { minLon: 112.5, maxLon: 127.5, minLat: 19.8, maxLat: 28.8 },
  'pacific-corridor': { minLon: 100, maxLon: 158, minLat: 5, maxLat: 50 },
  world: { minLon: -170, maxLon: 175, minLat: -58, maxLat: 74 },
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

export function getRegionPolygons(region: 'taiwan-strait' | 'pacific-corridor' | 'world'): GeoPolygon[] {
  if (region === 'taiwan-strait') {
    return [GEO_POLYGONS.CN, GEO_POLYGONS.TW, GEO_POLYGONS.PH];
  }
  if (region === 'pacific-corridor') {
    return [GEO_POLYGONS.CN, GEO_POLYGONS.TW, GEO_POLYGONS.JP, GEO_POLYGONS.KR, GEO_POLYGONS.PH, GEO_POLYGONS.VN];
  }
  return [GEO_POLYGONS.NA, GEO_POLYGONS.SA, GEO_POLYGONS.EU, GEO_POLYGONS.AF, GEO_POLYGONS.AS, GEO_POLYGONS.AU, GEO_POLYGONS.JP, GEO_POLYGONS.TW];
}
