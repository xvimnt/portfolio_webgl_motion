"use client";

import { memo } from "react";

type NodePoint = {
  x: number;
  y: number;
  lit?: boolean;
  r?: number;
};

const LEFT_NODES: NodePoint[] = [
  { x: 0, y: 40 },
  { x: 58, y: 120 },
  { x: 126, y: 48 },
  { x: 205, y: 112 },
  { x: 42, y: 215 },
  { x: 116, y: 205, lit: true, r: 4.5 },
  { x: 194, y: 235 },
  { x: 265, y: 170 },
  { x: 74, y: 315 },
  { x: 152, y: 340, lit: true, r: 4.0 },
  { x: 235, y: 320 },
  { x: 35, y: 425 },
  { x: 118, y: 445 },
  { x: 198, y: 465 },
  { x: 64, y: 550 },
  { x: 145, y: 590 },
  { x: 222, y: 635 },
  { x: 44, y: 685 },
  { x: 118, y: 740, lit: true, r: 4.2 },
  { x: 192, y: 790 },
  { x: 65, y: 845 },
];

const LEFT_EDGES: Array<[number, number]> = [
  [0, 1], [0, 2], [1, 2], [1, 4], [1, 5], [2, 3], [2, 5], [3, 5], [3, 6], [3, 7],
  [4, 5], [4, 8], [5, 6], [5, 8], [5, 9], [6, 7], [6, 9], [6, 10], [7, 10],
  [8, 9], [8, 11], [8, 12], [9, 10], [9, 12], [9, 13], [10, 13],
  [11, 12], [11, 14], [12, 13], [12, 14], [12, 15], [13, 15], [13, 16],
  [14, 15], [14, 17], [15, 16], [15, 17], [15, 18], [16, 18], [16, 19],
  [17, 18], [17, 20], [18, 19], [18, 20],
];

const RIGHT_NODES: NodePoint[] = [
  { x: 1205, y: 120 },
  { x: 1285, y: 62 },
  { x: 1365, y: 118 },
  { x: 1435, y: 56 },
  { x: 1185, y: 230 },
  { x: 1265, y: 210 },
  { x: 1345, y: 245, lit: true, r: 4.5 },
  { x: 1425, y: 215 },
  { x: 1165, y: 345 },
  { x: 1245, y: 340 },
  { x: 1325, y: 375 },
  { x: 1410, y: 355 },
  { x: 1190, y: 470 },
  { x: 1270, y: 485, lit: true, r: 4.0 },
  { x: 1355, y: 500 },
  { x: 1430, y: 470 },
  { x: 1205, y: 605 },
  { x: 1295, y: 620 },
  { x: 1385, y: 615, lit: true, r: 4.8 },
  { x: 1245, y: 735 },
  { x: 1335, y: 760, lit: true, r: 4.2 },
  { x: 1415, y: 740 },
  { x: 1285, y: 855 },
  { x: 1375, y: 865 },
];

const RIGHT_EDGES: Array<[number, number]> = [
  [0, 1], [0, 4], [0, 5], [1, 2], [1, 5], [1, 6], [2, 3], [2, 6], [2, 7], [3, 7],
  [4, 5], [4, 8], [4, 9], [5, 6], [5, 9], [5, 10], [6, 7], [6, 10], [6, 11], [7, 11],
  [8, 9], [8, 12], [9, 10], [9, 12], [9, 13], [10, 11], [10, 13], [10, 14], [11, 14], [11, 15],
  [12, 13], [12, 16], [13, 14], [13, 16], [13, 17], [14, 15], [14, 17], [14, 18], [15, 18],
  [16, 17], [16, 19], [17, 18], [17, 19], [17, 20], [18, 20], [18, 21],
  [19, 20], [19, 22], [20, 21], [20, 22], [20, 23], [21, 23], [22, 23],
];

function ThreeScene() {
  return (
    <div
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-[#060911]"
      aria-hidden="true"
    >
      {/* Editorial deep navy radial glow matching the reference banner */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 58% at 50% 44%, rgba(25, 39, 68, 0.56) 0%, rgba(13, 21, 38, 0.34) 48%, rgba(6, 9, 17, 0.96) 100%)",
        }}
      />

      {/* Subtle atmospheric slate-blue drifting glows */}
      <div
        className="ambient-blob-a absolute -top-28 left-1/4 h-[56vh] w-[52vw] rounded-full opacity-35 blur-[130px]"
        style={{
          background: "radial-gradient(circle, rgba(114, 140, 189, 0.22), transparent 68%)",
        }}
      />
      <div
        className="ambient-blob-b absolute -bottom-32 right-1/4 h-[52vh] w-[48vw] rounded-full opacity-30 blur-[140px]"
        style={{
          background: "radial-gradient(circle, rgba(84, 108, 156, 0.22), transparent 70%)",
        }}
      />

      {/* Geometric Neural Network Constellations on Left & Right Edges */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full opacity-90"
      >
        <defs>
          <radialGradient id="nodeGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#dce8ff" stopOpacity="0.95" />
            <stop offset="40%" stopColor="#8fa8d4" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#8fa8d4" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Left neural graph */}
        <g stroke="rgba(138, 155, 184, 0.14)" strokeWidth="1" fill="none">
          {LEFT_EDGES.map(([a, b], i) => (
            <line
              key={`le-${i}`}
              x1={LEFT_NODES[a].x}
              y1={LEFT_NODES[a].y}
              x2={LEFT_NODES[b].x}
              y2={LEFT_NODES[b].y}
            />
          ))}
        </g>

        {LEFT_NODES.map((n, i) => (
          <g key={`ln-${i}`}>
            {n.lit ? (
              <>
                <circle cx={n.x} cy={n.y} r={(n.r ?? 4) * 5.5} fill="url(#nodeGlow)" />
                <circle cx={n.x} cy={n.y} r={n.r ?? 4} fill="#c8d8f5" />
              </>
            ) : (
              <circle
                cx={n.x}
                cy={n.y}
                r={3.5}
                fill="#070b14"
                stroke="rgba(138, 155, 184, 0.28)"
                strokeWidth="1"
              />
            )}
          </g>
        ))}

        {/* Right neural graph */}
        <g stroke="rgba(138, 155, 184, 0.14)" strokeWidth="1" fill="none">
          {RIGHT_EDGES.map(([a, b], i) => (
            <line
              key={`re-${i}`}
              x1={RIGHT_NODES[a].x}
              y1={RIGHT_NODES[a].y}
              x2={RIGHT_NODES[b].x}
              y2={RIGHT_NODES[b].y}
            />
          ))}
        </g>

        {RIGHT_NODES.map((n, i) => (
          <g key={`rn-${i}`}>
            {n.lit ? (
              <>
                <circle cx={n.x} cy={n.y} r={(n.r ?? 4) * 5.5} fill="url(#nodeGlow)" />
                <circle cx={n.x} cy={n.y} r={n.r ?? 4} fill="#c8d8f5" />
              </>
            ) : (
              <circle
                cx={n.x}
                cy={n.y}
                r={3.5}
                fill="#070b14"
                stroke="rgba(138, 155, 184, 0.28)"
                strokeWidth="1"
              />
            )}
          </g>
        ))}
      </svg>

      {/* Subtle vignette so center content stays crisp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 85% 85% at 50% 50%, transparent 55%, rgba(4, 6, 12, 0.55) 100%)",
        }}
      />
    </div>
  );
}

export default memo(ThreeScene);
