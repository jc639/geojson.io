import type { Feature, Point, Polygon, Position } from 'geojson';
import { EMPTY_FORM, type InterestForm } from './schema';

export interface InterestGeometry {
  polygon: Polygon | null;
  point: Point | null;
}

export interface ParsedInterest extends InterestGeometry {
  form: InterestForm;
}

const round = (n: number) => Math.round(n * 1e7) / 1e7;

function cleanPosition(p: Position): Position {
  return [round(p[0]), round(p[1])];
}

function ringArea(ring: Position[]): number {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  }
  return a / 2; // >0 means clockwise in lng/lat
}

/** RFC 7946: exterior counter-clockwise, holes clockwise. */
function windPolygon(coords: Position[][]): Position[][] {
  return coords.map((ring, i) => {
    const r = ring.map(cleanPosition);
    const clockwise = ringArea(r) > 0;
    const wantClockwise = i !== 0;
    return clockwise === wantClockwise ? r : r.slice().reverse();
  });
}

/**
 * Build the file contents in exactly the shape unguided-processing
 * expects: polygon feature carrying properties, then an optional
 * point feature with empty properties.
 */
export function buildInterestFile(
  form: InterestForm,
  { polygon, point }: InterestGeometry
) {
  if (!polygon) throw new Error('A polygon is required');
  const properties: Record<string, unknown> = {
    name: form.name.trim(),
    category: form.category,
    is_premium: form.is_premium,
    priority: form.priority,
    lang: form.lang,
    transcript: form.transcript.trim()
  };
  if (form.image_url.trim()) properties.image_url = form.image_url.trim();

  const features: Feature[] = [
    {
      type: 'Feature',
      properties,
      geometry: {
        type: 'Polygon',
        coordinates: windPolygon(polygon.coordinates)
      }
    }
  ];
  if (point) {
    features.push({
      type: 'Feature',
      properties: {},
      geometry: { type: 'Point', coordinates: cleanPosition(point.coordinates) }
    });
  }
  return { type: 'FeatureCollection', features };
}

export function serializeInterestFile(
  form: InterestForm,
  geometry: InterestGeometry
): string {
  return JSON.stringify(buildInterestFile(form, geometry), null, 2) + '\n';
}

/** Parse a file's JSON into form + geometry. Lenient: never throws. */
export function parseInterestFile(
  sourceId: string,
  json: unknown
): ParsedInterest {
  const features: Feature[] = Array.isArray((json as any)?.features)
    ? (json as any).features
    : [];
  const polyFeature = features.find((f) => f?.geometry?.type === 'Polygon');
  const pointFeature = features.find((f) => f?.geometry?.type === 'Point');
  const p = (polyFeature?.properties ?? {}) as Record<string, unknown>;
  return {
    form: {
      ...EMPTY_FORM,
      sourceId,
      name: typeof p.name === 'string' ? p.name : '',
      category: typeof p.category === 'string' ? p.category : '',
      is_premium: p.is_premium === true,
      priority: Number.isInteger(p.priority) ? (p.priority as number) : 0,
      transcript: typeof p.transcript === 'string' ? p.transcript : '',
      image_url: typeof p.image_url === 'string' ? p.image_url : ''
    },
    polygon: (polyFeature?.geometry as Polygon) ?? null,
    point: (pointFeature?.geometry as Point) ?? null
  };
}
