"use client";
import { useId } from "react";
import {
  originalFocus,
  previewSource,
  framePhoto,
  detailScale,
} from "../lib/originals";
import {
  colors,
  type Custom,
  type Shot,
  embroiderySummary,
} from "../lib/model";
export const stitchView = (placement: string) =>
  placement === "Side panel" ? 1 : 0;
export const placementName = (place: string) =>
  place === "Sleeve"
    ? "Right sleeve"
    : place === "Chest"
      ? "Right chest"
      : place;

// Coordinates are percentages in the square, object-fit:contain gallery.
// Left and right refer to the person wearing the jacket.
type Zone = [x: number, y: number, width: number, angle: number];
const chest: Record<string, Zone> = {
  "RCJ-CAD": [39, 33, 15, -2],
  "RCJ-VOD": [35, 24, 15, 0],
  "RCJ-RX8": [35, 34, 16, 0],
  "RCJ-SUB": [36, 37, 15, 0],
  "RCJ-WEST": [34, 38, 15, 0],
  "RCJ-BMW": [36, 22, 15, 0],
  "RCJ-C1": [38, 33, 16, 0],
  "RCJ-GTR": [35, 35, 16, 0],
  "RCJ-ALFA": [35, 38, 16, 0],
  "RCJ-AMG": [38, 26, 14, 0],
  "RCJ-MX5": [37, 25, 15, 0],
  "RCJ-VW": [35, 28, 15, 0],
  "RCJ-SAN": [40, 36, 13, 0],
  "T27-001": [36, 28, 18, 0],
  "T27-004": [36, 49, 17, 0],
  "T27-005": [36, 30, 18, 0],
  "T27-007": [36, 33, 18, 0],
  "T27-008": [36, 47, 17, 0],
  "T27-010": [36, 30, 18, 0],
  "T27-013": [36, 33, 16, 0],
  "T27-016": [36, 43, 16, 0],
  "T27-017": [36, 28, 16, 0],
  "T27-018": [38, 27, 16, 0],
  "T27-019": [36, 32, 17, 0],
  "T27-021": [36, 30, 17, 0],
};
function zone(id: string, src: string, place: string): Zone {
  if (place === "Side panel") return [79, 55, 15, 13];
  if (place === "Chest")
    return src.includes("cadillac-blue")
      ? [36, 42, 16, 0]
      : chest[id] || [36, 32, 16, 0];
  const left = place === "Left sleeve";
  const [x, y, w] = src.includes("cadillac-pink")
    ? [22, 71.5, 9]
    : id === "RCJ-SAN"
      ? [25, 67, 16]
      : id === "RCJ-CAD"
        ? [17, 62, 20]
        : id === "RCJ-BMW"
          ? [16, 59, 11]
          : id === "RCJ-C1"
            ? [10, 60, 19]
            : id === "RCJ-VOD"
              ? [13, 64, 14]
              : id === "RCJ-WEST"
                ? [13, 62, 15]
                : id === "RCJ-RX8"
                  ? [14, 59, 16]
                  : id.startsWith("RCJ-")
                    ? [15, 61, 19]
                    : [17, 63, 21];
  return [
    left ? 100 - x : x,
    y,
    w,
    src.includes("cadillac-pink") ? 0 : left ? 82 : -82,
  ];
}
export function LetterPhoto({
  id,
  shot,
  custom,
  close = false,
  priority = false,
  thumbnail = false,
  detail = false,
}: {
  id: string;
  shot: Shot;
  custom?: Custom;
  close?: boolean;
  priority?: boolean;
  thumbnail?: boolean;
  detail?: boolean;
}) {
  const uid = useId().replace(/[^A-Za-z0-9]/g, "");
  const [x, y, w, angle] = zone(id, shot.src, custom?.placement || "Chest");
  const value = custom?.text.trim() || "";
  const color = colors[custom?.thread || ""] || custom?.thread || "#fff";
  const size = custom?.scale === "Small" ? 3.25 : 4.45;
  const chars = [...value].reduce(
    (n, c) =>
      n +
      (/[MWmw]/.test(c)
        ? 1
        : /[ .iIl'1]/.test(c)
          ? 0.36
          : /[A-Z]/.test(c)
            ? 0.78
            : 0.64),
    0,
  );
  const width = Math.min(
    w * (custom?.scale === "Small" ? 0.78 : 1),
    chars * size,
  );
  const scale = close
    ? Math.min(4.4, 65 / w)
    : detail
      ? detailScale
      : shot.src.includes("cadillac-pink")
        ? 1.27
        : 1;
  const pivot = close
    ? [x, y]
    : detail
      ? (originalFocus(shot.src) ??
        (id === "RCA-ALFACAP"
          ? [45, 45]
          : [id.startsWith("RCJ-") ? 50 : 60, id === "RCJ-CAD" ? 32 : 34]))
      : [50, 50];
  return (
    <span className="letterPhoto">
      <span
        className="photoSurface"
        style={{ transform: framePhoto(pivot, scale) }}
      >
        <img
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          src={thumbnail ? previewSource(shot.src, "thumb") : shot.src}
          alt={shot.alt}
          title={shot.title || shot.alt}
        />
        {custom && value && (
          <svg
            className="stitched"
            viewBox="0 0 100 100"
            role="img"
            aria-label={embroiderySummary(custom)}
          >
            <defs>
              <pattern
                id={"fiber" + uid}
                width=".42"
                height=".42"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(24)"
              >
                <rect width=".42" height=".42" fill={color} />
                <rect width=".12" height=".42" fill="white" opacity=".24" />
                <rect x=".32" width=".1" height=".42" opacity=".16" />
              </pattern>
            </defs>
            <g
              transform={"translate(" + x + " " + y + ") rotate(" + angle + ")"}
            >
              <text
                textAnchor="middle"
                dominantBaseline="central"
                textLength={width}
                lengthAdjust="spacingAndGlyphs"
                fontFamily={
                  custom.font === "Serif" ? "Georgia,serif" : "Arial,sans-serif"
                }
                fontWeight="900"
                fontStyle={custom.font === "Italic" ? "italic" : "normal"}
                fontSize={Math.min(size, (width / Math.max(chars, 0.1)) * 1.3)}
                stroke={custom.thread === "Black" ? "#ffffff88" : "#151310aa"}
                strokeWidth=".19"
                paintOrder="stroke"
                style={{ whiteSpace: "pre" }}
                fill={"url(#fiber" + uid + ")"}
              >
                {value}
              </text>
            </g>
          </svg>
        )}
      </span>
    </span>
  );
}
