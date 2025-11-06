"use client";

import { useMemo, useState } from "react";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { mergePolygonsByShortestBridges } from "@/lib/merge";
import { SVGMap } from "@/components/SVGMap";
import { z } from "zod";

const sample: FeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { id: "A" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [0, 0], [2, 0], [2, 2], [0, 2], [0, 0]
          ]
        ]
      }
    },
    {
      type: "Feature",
      properties: { id: "B" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [4.5, 0.5], [6.5, 0.5], [6.5, 2.5], [4.5, 2.5], [4.5, 0.5]
          ]
        ]
      }
    },
    {
      type: "Feature",
      properties: { id: "C" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [8.5, 3.5], [10.5, 3.5], [10.5, 5.5], [8.5, 5.5], [8.5, 3.5]
          ]
        ]
      }
    }
  ]
};

const fcSchema = z.object({ type: z.literal("FeatureCollection"), features: z.array(z.any()) });

export default function Page() {
  const [input, setInput] = useState<string>(JSON.stringify(sample, null, 2));
  const [corridorWidthKm, setCorridorWidthKm] = useState<number>(0.02);
  const [result, setResult] = useState<Feature<Polygon | MultiPolygon> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const parsed = useMemo(() => {
    try {
      const data = JSON.parse(input);
      const ok = fcSchema.safeParse(data);
      if (!ok.success) return null;
      return data as FeatureCollection;
    } catch {
      return null;
    }
  }, [input]);

  async function onRun() {
    setBusy(true);
    setError(null);
    try {
      if (!parsed) throw new Error("Invalid FeatureCollection JSON");
      const polys: Feature<Polygon | MultiPolygon>[] = parsed.features
        .map((f) => f as Feature<Polygon | MultiPolygon>)
        .filter((f) => f.geometry && (f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon"));
      if (polys.length < 2) throw new Error("Provide at least two polygons");
      const merged = mergePolygonsByShortestBridges(polys, { corridorWidthKm });
      setResult(merged);
    } catch (e: any) {
      setError(e?.message ?? "Unknown error");
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>Merge Disjoint Polygons by Shortest Bridges</h1>
      <div className="grid">
        <div className="card">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <label>Input GeoJSON FeatureCollection</label>
            <button onClick={() => setInput(JSON.stringify(sample, null, 2))}>Load sample</button>
          </div>
          <textarea value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
          <div className="row" style={{ marginTop: 8 }}>
            <label>Corridor width (km)</label>
            <input type="number" step="0.005" min="0.001" value={corridorWidthKm}
              onChange={(e) => setCorridorWidthKm(parseFloat(e.target.value))} />
            <button onClick={onRun} disabled={!parsed || busy}>{busy ? "Processing..." : "Merge"}</button>
          </div>
          {error && <p className="small" style={{ color: "#b91c1c" }}>{error}</p>}
        </div>
        <div className="card">
          <label>Result</label>
          {result ? (
            <>
              <pre>{JSON.stringify(result, null, 2)}</pre>
            </>
          ) : (
            <p className="small">Run the merge to see output.</p>
          )}
        </div>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <label>Preview</label>
        <SVGMap input={parsed ?? sample} result={result ?? undefined} />
      </div>
    </main>
  );
}
