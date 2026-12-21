export interface EarthSite {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  elevationM: number;
  category: 'Observatory' | 'Climate Station' | 'Spaceport';
  note: string;
}

export const EARTH_REFERENCE_SITES: EarthSite[] = [
  {
    id: 'mauna-loa',
    name: 'Mauna Loa Atmospheric Observatory',
    region: 'Hawaii, USA',
    lat: 19.5362,
    lon: -155.5763,
    elevationM: 3397,
    category: 'Climate Station',
    note: 'Reference atmospheric baseline site (static coordinate sample).',
  },
  {
    id: 'paranal',
    name: 'Paranal Observatory (VLT)',
    region: 'Atacama Desert, Chile',
    lat: -24.6272,
    lon: -70.4042,
    elevationM: 2635,
    category: 'Observatory',
    note: 'Southern hemisphere optical/infrared observatory reference.',
  },
  {
    id: 'svalbard',
    name: 'Svalbard Satellite Station',
    region: 'Svalbard, Norway',
    lat: 78.2307,
    lon: 15.4078,
    elevationM: 458,
    category: 'Spaceport',
    note: 'High-latitude polar-orbit ground station reference.',
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru Space Operations Center',
    region: 'Karnataka, India',
    lat: 12.9716,
    lon: 77.5946,
    elevationM: 920,
    category: 'Spaceport',
    note: 'Planetary & orbital telemetry reference coordinate.',
  },
];

export interface CelestialBodySpec {
  id: string;
  name: string;
  classification: string;
  color: string;
  radiusScene: number;
  orbitRadiusScene: number;
  orbitalSpeedScene: number;
  inclinationDeg: number;
  hasRings?: boolean;
  illustrativeNote: string;
  referenceMetadata: {
    meanRadiusKm: string;
    semiMajorAxisAU: string;
    orbitalPeriodDays: string;
    surfaceTempK: string;
  };
}

export const CELESTIAL_BODIES: CelestialBodySpec[] = [
  {
    id: 'sun',
    name: 'Sun (Sol)',
    classification: 'G2V Main-Sequence Star',
    color: '#fbbf24',
    radiusScene: 2.3,
    orbitRadiusScene: 0,
    orbitalSpeedScene: 0,
    inclinationDeg: 0,
    illustrativeNote: 'Scene scale compressed for interactive 3D inspection.',
    referenceMetadata: {
      meanRadiusKm: '696,340 km (reference)',
      semiMajorAxisAU: '0.00 AU',
      orbitalPeriodDays: '—',
      surfaceTempK: '~5,778 K',
    },
  },
  {
    id: 'mercury',
    name: 'Mercury',
    classification: 'Terrestrial Planet',
    color: '#94a3b8',
    radiusScene: 0.32,
    orbitRadiusScene: 4.2,
    orbitalSpeedScene: 1.55,
    inclinationDeg: 7.0,
    illustrativeNote: 'Illustrative orbital speed & radius (non-ephemeris).',
    referenceMetadata: {
      meanRadiusKm: '2,439.7 km',
      semiMajorAxisAU: '0.387 AU',
      orbitalPeriodDays: '87.97 d',
      surfaceTempK: '100–700 K',
    },
  },
  {
    id: 'venus',
    name: 'Venus',
    classification: 'Terrestrial Planet',
    color: '#f59e0b',
    radiusScene: 0.52,
    orbitRadiusScene: 6.2,
    orbitalSpeedScene: 1.12,
    inclinationDeg: 3.39,
    illustrativeNote: 'Illustrative orbital speed & radius (non-ephemeris).',
    referenceMetadata: {
      meanRadiusKm: '6,051.8 km',
      semiMajorAxisAU: '0.723 AU',
      orbitalPeriodDays: '224.70 d',
      surfaceTempK: '~737 K',
    },
  },
  {
    id: 'earth',
    name: 'Earth',
    classification: 'Terrestrial Planet',
    color: '#38bdf8',
    radiusScene: 0.58,
    orbitRadiusScene: 8.5,
    orbitalSpeedScene: 0.85,
    inclinationDeg: 0.0,
    illustrativeNote: 'Illustrative orbital speed & radius (non-ephemeris).',
    referenceMetadata: {
      meanRadiusKm: '6,371.0 km',
      semiMajorAxisAU: '1.000 AU',
      orbitalPeriodDays: '365.25 d',
      surfaceTempK: '~288 K',
    },
  },
  {
    id: 'mars',
    name: 'Mars',
    classification: 'Terrestrial Planet',
    color: '#ef4444',
    radiusScene: 0.42,
    orbitRadiusScene: 11.0,
    orbitalSpeedScene: 0.65,
    inclinationDeg: 1.85,
    illustrativeNote: 'Illustrative orbital speed & radius (non-ephemeris).',
    referenceMetadata: {
      meanRadiusKm: '3,389.5 km',
      semiMajorAxisAU: '1.524 AU',
      orbitalPeriodDays: '686.98 d',
      surfaceTempK: '~210 K',
    },
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    classification: 'Gas Giant',
    color: '#fb923c',
    radiusScene: 1.15,
    orbitRadiusScene: 14.8,
    orbitalSpeedScene: 0.42,
    inclinationDeg: 1.3,
    illustrativeNote: 'Illustrative orbital speed & radius (non-ephemeris).',
    referenceMetadata: {
      meanRadiusKm: '69,911 km',
      semiMajorAxisAU: '5.204 AU',
      orbitalPeriodDays: '4,332.59 d',
      surfaceTempK: '~165 K (1 bar)',
    },
  },
  {
    id: 'saturn',
    name: 'Saturn',
    classification: 'Gas Giant (Ringed)',
    color: '#eab308',
    radiusScene: 0.96,
    orbitRadiusScene: 18.8,
    orbitalSpeedScene: 0.31,
    inclinationDeg: 2.49,
    hasRings: true,
    illustrativeNote: 'Illustrative orbital speed & radius (non-ephemeris).',
    referenceMetadata: {
      meanRadiusKm: '58,232 km',
      semiMajorAxisAU: '9.582 AU',
      orbitalPeriodDays: '10,759 d',
      surfaceTempK: '~134 K (1 bar)',
    },
  },
];

export interface AtmosphericLayerSpec {
  id: string;
  name: string;
  altitudeRangeKm: string;
  radiusScene: number;
  color: string;
  opacity: number;
  description: string;
}

export const ATMOSPHERIC_LAYERS: AtmosphericLayerSpec[] = [
  {
    id: 'troposphere',
    name: 'Troposphere',
    altitudeRangeKm: '0 – 12 km',
    radiusScene: 2.12,
    color: '#38bdf8',
    opacity: 0.22,
    description: 'Weather systems, convective clouds, and surface boundary-layer winds (illustrative shell).',
  },
  {
    id: 'stratosphere',
    name: 'Stratosphere',
    altitudeRangeKm: '12 – 50 km',
    radiusScene: 2.28,
    color: '#22d3ee',
    opacity: 0.16,
    description: 'Ozone absorption layer and stratospheric jet streams (illustrative shell).',
  },
  {
    id: 'mesosphere',
    name: 'Mesosphere',
    altitudeRangeKm: '50 – 85 km',
    radiusScene: 2.46,
    color: '#818cf8',
    opacity: 0.12,
    description: 'Upper-atmosphere radiative cooling and meteor ablation zone (illustrative shell).',
  },
  {
    id: 'thermosphere',
    name: 'Thermosphere',
    altitudeRangeKm: '85 – 600 km',
    radiusScene: 2.68,
    color: '#a855f7',
    opacity: 0.09,
    description: 'Low-Earth orbit drag regime and auroral ionization region (illustrative shell).',
  },
];

export interface SampleSatelliteSpec {
  id: string;
  name: string;
  orbitType: 'LEO' | 'SSO' | 'MEO';
  altitudeKm: number;
  inclinationDeg: number;
  raanDeg: number;
  periodMinutes: number;
  color: string;
  description: string;
}

export const SAMPLE_SATELLITES: SampleSatelliteSpec[] = [
  {
    id: 'iss-sample',
    name: 'ISS-Sample (LEO)',
    orbitType: 'LEO',
    altitudeKm: 420,
    inclinationDeg: 51.6,
    raanDeg: 20,
    periodMinutes: 93,
    color: '#38bdf8',
    description: 'Sample orbital trajectory modeled after a 51.6° inclination LEO station. Not live TLE.',
  },
  {
    id: 'sentinel2-sample',
    name: 'Sentinel-2-Sample (SSO)',
    orbitType: 'SSO',
    altitudeKm: 786,
    inclinationDeg: 98.6,
    raanDeg: 110,
    periodMinutes: 100,
    color: '#22d3ee',
    description: 'Sample sun-synchronous Earth observation orbit for planetary imagery PoC. Not live TLE.',
  },
  {
    id: 'terra-sample',
    name: 'Terra-EOS-Sample (SSO)',
    orbitType: 'SSO',
    altitudeKm: 705,
    inclinationDeg: 98.2,
    raanDeg: 200,
    periodMinutes: 99,
    color: '#a855f7',
    description: 'Sample atmospheric & land-surface monitoring orbit. Not live TLE.',
  },
  {
    id: 'hubble-sample',
    name: 'HST-Sample (LEO)',
    orbitType: 'LEO',
    altitudeKm: 540,
    inclinationDeg: 28.5,
    raanDeg: 295,
    periodMinutes: 95,
    color: '#f59e0b',
    description: 'Sample low-inclination space observatory orbit. Not live TLE.',
  },
];
