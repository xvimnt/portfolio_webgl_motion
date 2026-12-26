"use client";

import { memo, useEffect, useState } from "react";

type NodePoint = {
  x: number;
  y: number;
  r?: number;
  delay?: string;
  duration?: string;
};

const LEFT_NODES: NodePoint[] = [
  { x: 0, y: 40 },
  { x: 58, y: 120, delay: "0.4s", duration: "6.2s" },
  { x: 126, y: 48 },
  { x: 205, y: 112, delay: "2.2s", duration: "7.4s" },
  { x: 42, y: 215 },
  { x: 116, y: 205, r: 4.5, delay: "0s", duration: "5.8s" },
  { x: 194, y: 235 },
  { x: 278, y: 165, delay: "3.1s", duration: "6.8s" },
  { x: 74, y: 315 },
  { x: 152, y: 340, r: 4.0, delay: "1.6s", duration: "6.4s" },
  { x: 245, y: 320, delay: "4.0s", duration: "7.2s" },
  { x: 35, y: 425 },
  { x: 118, y: 445, delay: "2.7s", duration: "5.9s" },
  { x: 218, y: 465 },
  { x: 64, y: 550 },
  { x: 145, y: 590, delay: "0.9s", duration: "7.0s" },
  { x: 235, y: 635, delay: "3.6s", duration: "6.1s" },
  { x: 44, y: 685 },
  { x: 118, y: 740, r: 4.2, delay: "1.2s", duration: "6.6s" },
  { x: 202, y: 790 },
  { x: 65, y: 845, delay: "4.5s", duration: "5.7s" },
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
  { x: 1195, y: 120, delay: "1.1s", duration: "6.5s" },
  { x: 1285, y: 62 },
  { x: 1365, y: 118, delay: "3.4s", duration: "7.1s" },
  { x: 1435, y: 56 },
  { x: 1175, y: 230 },
  { x: 1265, y: 210, delay: "2.0s", duration: "5.9s" },
  { x: 1345, y: 245, r: 4.5, delay: "0.3s", duration: "6.7s" },
  { x: 1425, y: 215 },
  { x: 1155, y: 345, delay: "4.2s", duration: "6.3s" },
  { x: 1245, y: 340 },
  { x: 1325, y: 375, delay: "1.5s", duration: "7.4s" },
  { x: 1410, y: 355 },
  { x: 1185, y: 470 },
  { x: 1270, y: 485, r: 4.0, delay: "2.8s", duration: "6.0s" },
  { x: 1355, y: 500 },
  { x: 1430, y: 470, delay: "0.7s", duration: "6.9s" },
  { x: 1205, y: 605 },
  { x: 1295, y: 620, delay: "3.9s", duration: "5.6s" },
  { x: 1385, y: 615, r: 4.8, delay: "1.9s", duration: "6.4s" },
  { x: 1245, y: 735 },
  { x: 1335, y: 760, r: 4.2, delay: "0.5s", duration: "7.2s" },
  { x: 1415, y: 740 },
  { x: 1285, y: 855, delay: "2.4s", duration: "6.1s" },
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

// Subtle inner constellation behind Bento cards so glassmorphism catches shifting light
const CENTER_NODES: NodePoint[] = [
  { x: 420, y: 185, r: 5, delay: "0s", duration: "7.5s" },
  { x: 560, y: 295, r: 4.5, delay: "2.3s", duration: "6.4s" },
  { x: 720, y: 165, r: 5.2, delay: "4.1s", duration: "8.0s" },
  { x: 895, y: 265, r: 4.5, delay: "1.2s", duration: "6.8s" },
  { x: 1020, y: 190, r: 5, delay: "3.4s", duration: "7.2s" },
  { x: 470, y: 650, r: 4.8, delay: "1.8s", duration: "6.9s" },
  { x: 640, y: 740, r: 5.2, delay: "3.9s", duration: "7.6s" },
  { x: 840, y: 690, r: 4.6, delay: "0.6s", duration: "6.5s" },
  { x: 990, y: 615, r: 5, delay: "2.9s", duration: "7.3s" },
];

const CENTER_EDGES: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [5, 6], [6, 7], [7, 8], [3, 8], [2, 7],
];

function ThreeScene() {
  // Periodically rotate which cluster has boosted illumination so glass cards visibly refract changing light
  const [activePhase, setActivePhase] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActivePhase((prev) => (prev + 1) % 3);
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  const renderGraph = (
    prefix: string,
    nodes: NodePoint[],
    edges: Array<[number, number]>,
    phaseGroup: number,
    baseOpacity = 1
  ) => {
    const boosted = activePhase === phaseGroup;
    return (
      <g opacity={baseOpacity}>
        <g
          stroke={boosted ? "rgba(176, 198, 236, 0.24)" : "rgba(138, 155, 184, 0.13)"}
          strokeWidth="1"
          fill="none"
          style={{ transition: "stroke 1800ms ease-in-out" }}
        >
          {edges.map(([a, b], i) => (
            <line
              key={`${prefix}-e-${i}`}
              x1={nodes[a].x}
              y1={nodes[a].y}
              x2={nodes[b].x}
              y2={nodes[b].y}
              className={i % 3 === 0 ? "neural-edge-pulse" : undefined}
              style={
                i % 3 === 0
                  ? { animationDelay: `${(i % 7) * 0.7}s` }
                  : undefined
              }
            />
          ))}
        </g>

        {nodes.map((n, i) => {
          const isLit = Boolean(n.delay);
          const radius = n.r ?? 3.8;
          return (
            <g key={`${prefix}-n-${i}`}>
              {isLit ? (
                <g
                  className="neural-node-pulse"
                  style={{
                    animationDelay: n.delay,
                    animationDuration: n.duration ?? "6.5s",
                  }}
                >
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={boosted ? radius * 11 : radius * 7.5}
                    fill="url(#nodeGlow)"
                    style={{ transition: "r 1800ms ease-in-out" }}
                  />
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={radius}
                    fill={boosted ? "#e8f0ff" : "#b8cbe8"}
                    style={{ transition: "fill 1800ms ease-in-out" }}
                  />
                </g>
              ) : (
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={3.2}
                  fill="#070b14"
                  stroke={boosted ? "rgba(176, 198, 236, 0.36)" : "rgba(138, 155, 184, 0.24)"}
                  strokeWidth="1"
                  style={{ transition: "stroke 1800ms ease-in-out" }}
                />
              )}
            </g>
          );
        })}
      </g>
    );
  };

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

      {/* Shifting atmospheric slate-blue drifting glows behind glassmorphic cards */}
      <div
        className="ambient-blob-a absolute -top-24 left-[18%] h-[56vh] w-[52vw] rounded-full blur-[120px] transition-opacity duration-[2000ms]"
        style={{
          opacity: activePhase === 0 ? 0.52 : 0.26,
          background: "radial-gradient(circle, rgba(130, 162, 219, 0.32), transparent 68%)",
        }}
      />
      <div
        className="ambient-blob-b absolute -bottom-28 right-[18%] h-[54vh] w-[50vw] rounded-full blur-[130px] transition-opacity duration-[2000ms]"
        style={{
          opacity: activePhase === 1 ? 0.52 : 0.24,
          background: "radial-gradient(circle, rgba(112, 146, 209, 0.30), transparent 70%)",
        }}
      />
      <div
        className="ambient-blob-c absolute top-[28%] left-[36%] h-[42vh] w-[36vw] rounded-full blur-[110px] transition-opacity duration-[2000ms]"
        style={{
          opacity: activePhase === 2 ? 0.48 : 0.18,
          background: "radial-gradient(circle, rgba(168, 194, 240, 0.28), transparent 68%)",
        }}
      />

      {/* Geometric Neural Network Constellations (edges + subtle center nodes for glassmorphism) */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id="nodeGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#eef4ff" stopOpacity="0.98" />
            <stop offset="35%" stopColor="#9ab4e0" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#8fa8d4" stopOpacity="0" />
          </radialGradient>
        </defs>

        {renderGraph("c", CENTER_NODES, CENTER_EDGES, 2, 0.62)}
        {renderGraph("l", LEFT_NODES, LEFT_EDGES, 0, 0.95)}
        {renderGraph("r", RIGHT_NODES, RIGHT_EDGES, 1, 0.95)}
      </svg>

      {/* Subtle vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 88% 88% at 50% 50%, transparent 58%, rgba(4, 6, 12, 0.52) 100%)",
        }}
      />
    </div>
  );
}

export default memo(ThreeScene);
