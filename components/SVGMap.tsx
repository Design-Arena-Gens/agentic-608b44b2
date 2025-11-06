"use client";

import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from "geojson";
import { memo, useMemo } from "react";

function bboxOf(fc: FeatureCollection | Feature<Polygon | MultiPolygon>) {
  const coords: Position[] = [];
  const visit = (geom: Polygon | MultiPolygon) => {
    if (geom.type === "Polygon") {
      geom.coordinates.forEach(r => r.forEach(p => coords.push(p)));
    } else {
      geom.coordinates.forEach(poly => poly.forEach(r => r.forEach(p => coords.push(p))));
    }
  };
  if ((fc as any).type === "FeatureCollection") {
    (fc as FeatureCollection).features.forEach(f => {
      if (!f.geometry) return;
      if (f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon") visit(f.geometry);
    });
  } else {
    const f = fc as Feature<Polygon | MultiPolygon>;
    visit(f.geometry);
  }
  const xs = coords.map(c => c[0]);
  const ys = coords.map(c => c[1]);
  const xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), ymax = Math.max(...ys);
  return { xmin, xmax, ymin, ymax };
}

function projFactory(b: { xmin: number; xmax: number; ymin: number; ymax: number }, w: number, h: number) {
  const pad = 20;
  const width = w - pad * 2;
  const height = h - pad * 2;
  const dx = b.xmax - b.xmin || 1;
  const dy = b.ymax - b.ymin || 1;
  const scale = Math.min(width / dx, height / dy);
  return (pos: Position) => {
    const x = pad + (pos[0] - b.xmin) * scale;
    const y = pad + height - (pos[1] - b.ymin) * scale; // invert y for screen coords
    return [x, y] as [number, number];
  };
}

function pathForPolygon(geom: Polygon, project: (p: Position) => [number, number]) {
  return geom.coordinates
    .map(ring =>
      "M " + ring.map(p => project(p).join(",")).join(" L ") + " Z"
    )
    .join(" ");
}

function pathForMultiPolygon(geom: MultiPolygon, project: (p: Position) => [number, number]) {
  return geom.coordinates
    .map(poly => poly.map(ring => "M " + ring.map(p => project(p).join(",")).join(" L ") + " Z").join(" "))
    .join(" ");
}

export const SVGMap = memo(function SVGMap({ input, result }: {
  input: FeatureCollection;
  result?: Feature<Polygon | MultiPolygon>;
}) {
  const bbox = useMemo(() => bboxOf(result ?? input), [input, result]);
  const width = 1000, height = 500;
  const project = useMemo(() => projFactory(bbox, width, height), [bbox]);

  return (
    <svg viewBox={`0 0 ${width} ${height}`}>
      {/* Input polygons */}
      {input.features.map((f, idx) => (
        f.geometry && (f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon") ? (
          <path key={idx}
            d={f.geometry.type === "Polygon" ? pathForPolygon(f.geometry, project) : pathForMultiPolygon(f.geometry, project)}
            fill="#60a5fa55" stroke="#3b82f6" strokeWidth={2} />
        ) : null
      ))}
      {/* Result overlay */}
      {result && (
        <path
          d={result.geometry.type === "Polygon" ? pathForPolygon(result.geometry, project) : pathForMultiPolygon(result.geometry, project)}
          fill="#10b98133" stroke="#059669" strokeWidth={3} />
      )}
    </svg>
  );
});
