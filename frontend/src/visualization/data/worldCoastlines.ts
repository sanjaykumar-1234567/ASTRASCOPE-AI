// Simplified continental outlines (Natural Earth 110m-derived coarse polygons) and lat/lon graticules
// Used strictly as a lightweight geographic background reference for 2D SGP4 ground tracks.

export interface GeoPolygonFeature {
  type: 'Feature';
  properties: { name: string };
  geometry: {
    type: 'Polygon';
    coordinates: [number, number][][];
  };
}

export const WORLD_CONTINENTS_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature',
      properties: { name: 'North America' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-168, 65], [-160, 71], [-140, 70], [-125, 72], [-95, 74], [-78, 68],
          [-64, 62], [-55, 52], [-66, 44], [-75, 35], [-81, 25], [-83, 30],
          [-90, 29], [-97, 26], [-96, 19], [-87, 21], [-83, 10], [-78, 8],
          [-85, 11], [-93, 15], [-105, 20], [-112, 28], [-117, 32], [-124, 42],
          [-130, 54], [-148, 60], [-162, 55], [-168, 65],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Greenland' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-52, 60], [-42, 60], [-22, 70], [-18, 81], [-45, 83], [-70, 77], [-55, 68], [-52, 60],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'South America' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -14],
          [-40, -22], [-48, -28], [-54, -34], [-62, -41], [-67, -50], [-68, -55],
          [-74, -52], [-73, -42], [-71, -30], [-70, -18], [-77, -12], [-81, -5], [-78, 9],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Europe' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-9, 37], [-9, 43], [-2, 43], [-5, 48], [2, 51], [8, 54], [10, 58],
          [5, 61], [15, 69], [28, 71], [40, 67], [58, 69], [60, 55], [44, 43],
          [29, 41], [23, 37], [16, 38], [12, 44], [5, 43], [-5, 36], [-9, 37],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'United Kingdom & Ireland' },
      geometry: {
        type: 'Polygon',
        coordinates: [[[-6, 50], [1.5, 51], [-2, 58], [-6, 57], [-6, 50]]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Africa' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-6, 36], [10, 37], [25, 32], [33, 31], [43, 12], [51, 12],
          [41, -2], [40, -15], [33, -26], [20, -35], [15, -26], [12, -12],
          [9, 4], [2, 6], [-8, 5], [-17, 15], [-15, 25], [-6, 36],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Madagascar' },
      geometry: {
        type: 'Polygon',
        coordinates: [[[44, -25], [47, -25], [50, -13], [46, -15], [44, -25]]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Asia' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [29, 41], [44, 43], [60, 55], [58, 69], [75, 73], [105, 77], [140, 73],
          [170, 66], [162, 55], [142, 53], [135, 44], [129, 35], [122, 39],
          [121, 31], [114, 22], [108, 16], [104, 2], [98, 10], [91, 22],
          [80, 10], [77, 8], [68, 23], [56, 26], [48, 30], [35, 31], [29, 41],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Japan' },
      geometry: {
        type: 'Polygon',
        coordinates: [[[130, 31], [136, 34], [141, 38], [145, 44], [140, 42], [135, 36], [130, 31]]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Indonesia & Maritime SE Asia' },
      geometry: {
        type: 'Polygon',
        coordinates: [[[96, 5], [106, -6], [118, -8], [128, -4], [122, 1], [105, 1], [96, 5]]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Australia' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [114, -22], [122, -17], [131, -12], [137, -15], [142, -11], [150, -22],
          [153, -29], [149, -37], [139, -36], [129, -32], [115, -34], [114, -22],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Antarctica' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-180, -72], [-120, -73], [-60, -64], [0, -70], [60, -68], [120, -67],
          [180, -72], [180, -85], [-180, -85], [-180, -72],
        ]],
      },
    },
  ],
};

export const GRATICULE_PATHS: [number, number][][] = [
  // Equator & major parallels
  ...[0, -30, 30, -60, 60].map((lat) => [[-180, lat], [180, lat]] as [number, number][]),
  // Prime meridian & 60 deg meridians
  ...[0, -60, 60, -120, 120, -180, 180].map((lon) => [[lon, -85], [lon, 85]] as [number, number][]),
];
