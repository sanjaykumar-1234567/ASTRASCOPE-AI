import {
  Color,
  EllipsoidTerrainProvider,
  GridImageryProvider,
  ImageryProvider,
  Ion,
  IonImageryProvider,
  OpenStreetMapImageryProvider,
  UrlTemplateImageryProvider,
} from 'cesium';

export type ImageryLayerId = 'osm' | 'nasa-gibs' | 'ion-aerial' | 'grid';

export interface ImageryLayerOption {
  id: ImageryLayerId;
  label: string;
  attribution: string;
  requiresIonToken: boolean;
}

export const IMAGERY_LAYER_OPTIONS: ImageryLayerOption[] = [
  {
    id: 'osm',
    label: 'OpenStreetMap Standard',
    attribution: '© OpenStreetMap contributors (Keyless)',
    requiresIonToken: false,
  },
  {
    id: 'nasa-gibs',
    label: 'NASA GIBS Blue Marble',
    attribution: 'NASA EOSDIS GIBS (Keyless)',
    requiresIonToken: false,
  },
  {
    id: 'ion-aerial',
    label: 'Cesium Ion World Imagery',
    attribution: 'Cesium Ion (Authenticated)',
    requiresIonToken: true,
  },
  {
    id: 'grid',
    label: 'Procedural Coordinate Grid (Offline)',
    attribution: 'Cesium Ellipsoid & GridImageryProvider',
    requiresIonToken: false,
  },
];

export function getConfiguredIonToken(): string | null {
  const raw = import.meta.env.VITE_CESIUM_ION_TOKEN as string | undefined;
  const trimmed = raw?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

export function getDefaultImageryLayerId(): ImageryLayerId {
  return getConfiguredIonToken() ? 'ion-aerial' : 'osm';
}

export function createKeylessTerrainProvider(): EllipsoidTerrainProvider {
  return new EllipsoidTerrainProvider();
}

export async function createCesiumImageryProvider(
  layerId: ImageryLayerId
): Promise<{ provider: ImageryProvider; effectiveId: ImageryLayerId; warning: string | null }> {
  const ionToken = getConfiguredIonToken();
  Ion.defaultAccessToken = ionToken ?? '';

  if (layerId === 'ion-aerial') {
    if (!ionToken) {
      return {
        provider: new OpenStreetMapImageryProvider({ url: 'https://tile.openstreetmap.org/' }),
        effectiveId: 'osm',
        warning:
          'VITE_CESIUM_ION_TOKEN is not configured. Using keyless OpenStreetMap imagery.',
      };
    }
    try {
      const ionProvider = await IonImageryProvider.fromAssetId(2);
      return { provider: ionProvider, effectiveId: 'ion-aerial', warning: null };
    } catch (err) {
      return {
        provider: new OpenStreetMapImageryProvider({ url: 'https://tile.openstreetmap.org/' }),
        effectiveId: 'osm',
        warning: `Cesium Ion authentication failed (${err instanceof Error ? err.message : 'invalid token'}). Fell back to keyless OpenStreetMap.`,
      };
    }
  }

  if (layerId === 'nasa-gibs') {
    return {
      provider: new UrlTemplateImageryProvider({
        url: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg',
        maximumLevel: 8,
        credit: 'NASA EOSDIS GIBS',
      }),
      effectiveId: 'nasa-gibs',
      warning: null,
    };
  }

  if (layerId === 'grid') {
    return {
      provider: new GridImageryProvider({
        color: Color.CYAN.withAlpha(0.5),
        backgroundColor: Color.fromCssColorString('#071226'),
      }),
      effectiveId: 'grid',
      warning: null,
    };
  }

  return {
    provider: new OpenStreetMapImageryProvider({ url: 'https://tile.openstreetmap.org/' }),
    effectiveId: 'osm',
    warning: null,
  };
}
