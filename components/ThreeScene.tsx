"use client";

import { memo } from "react";

const FIREFLIES = [
  { left: "11%", top: "68%", size: 4, delay: "0s", duration: "10.5s", color: "#f6d87b" },
  { left: "19%", top: "38%", size: 3, delay: "2.1s", duration: "12s", color: "#9ee6b8" },
  { left: "27%", top: "79%", size: 5, delay: "4.4s", duration: "9.8s", color: "#f6d87b" },
  { left: "36%", top: "26%", size: 3, delay: "1.3s", duration: "11.6s", color: "#f7e7aa" },
  { left: "44%", top: "62%", size: 4, delay: "5.2s", duration: "13.2s", color: "#9ee6b8" },
  { left: "53%", top: "34%", size: 3.5, delay: "3.1s", duration: "10.2s", color: "#f6d87b" },
  { left: "61%", top: "74%", size: 4.5, delay: "0.7s", duration: "11.4s", color: "#a4ecc0" },
  { left: "71%", top: "48%", size: 3, delay: "4.8s", duration: "12.8s", color: "#f6d87b" },
  { left: "79%", top: "29%", size: 4, delay: "2.6s", duration: "10.8s", color: "#f7e7aa" },
  { left: "86%", top: "66%", size: 5, delay: "6.1s", duration: "11.9s", color: "#9ee6b8" },
  { left: "92%", top: "44%", size: 3, delay: "1.8s", duration: "13.4s", color: "#f6d87b" },
  { left: "8%", top: "24%", size: 3.5, delay: "3.7s", duration: "12.2s", color: "#a4ecc0" },
  { left: "49%", top: "84%", size: 4, delay: "2.9s", duration: "9.6s", color: "#f6d87b" },
  { left: "66%", top: "20%", size: 3, delay: "5.8s", duration: "12.5s", color: "#a4ecc0" },
  { left: "23%", top: "54%", size: 3.5, delay: "6.8s", duration: "11.1s", color: "#f7e7aa" },
  { left: "83%", top: "82%", size: 3, delay: "0.4s", duration: "10.4s", color: "#f6d87b" },
] as const;

type FernConfig = {
  x: number;
  y: number;
  scale: number;
  angle: number;
  flip?: boolean;
  color: string;
  highlight?: string;
};

type VineConfig = {
  x: number;
  top: number;
  length: number;
  curve: number;
  color: string;
  leafColor: string;
  leaves: number;
};

const MID_FERNS: FernConfig[] = [
  { x: 165, y: 825, scale: 1.05, angle: -24, color: "#153d29", highlight: "#296949" },
  { x: 245, y: 842, scale: 0.9, angle: 18, color: "#133825", highlight: "#245c40" },
  { x: 405, y: 862, scale: 0.85, angle: -18, color: "#143b27", highlight: "#266043" },
  { x: 545, y: 874, scale: 0.72, angle: 26, color: "#133825", highlight: "#245c40" },
  { x: 890, y: 872, scale: 0.78, angle: -26, color: "#133825", highlight: "#245c40" },
  { x: 1030, y: 856, scale: 0.95, angle: 20, color: "#153d29", highlight: "#2a6d4b" },
  { x: 1215, y: 838, scale: 1.08, angle: -16, color: "#133825", highlight: "#245c40" },
  { x: 1300, y: 818, scale: 0.96, angle: 28, color: "#16402b", highlight: "#2d714e" },
];

const FOREGROUND_FERNS: FernConfig[] = [
  { x: 28, y: 902, scale: 1.55, angle: -34, color: "#0b2418", highlight: "#1f5439" },
  { x: 112, y: 906, scale: 1.38, angle: -10, color: "#0a2015", highlight: "#1c4b33" },
  { x: 196, y: 912, scale: 1.12, angle: 24, color: "#0d291b", highlight: "#225a3d" },
  { x: 326, y: 915, scale: 0.95, angle: -14, color: "#0b2317", highlight: "#1e5036" },
  { x: 472, y: 918, scale: 0.8, angle: 18, color: "#0d281a", highlight: "#235a3d" },
  { x: 968, y: 918, scale: 0.84, angle: -18, color: "#0c2619", highlight: "#21573b" },
  { x: 1118, y: 915, scale: 1.0, angle: 16, color: "#0b2317", highlight: "#1f5238" },
  { x: 1254, y: 910, scale: 1.24, angle: -24, color: "#0d291b", highlight: "#235d3f" },
  { x: 1344, y: 905, scale: 1.44, angle: 12, color: "#0a2015", highlight: "#1b4a32" },
  { x: 1418, y: 902, scale: 1.58, angle: 34, color: "#091d13", highlight: "#1a4831" },
];

const HANGING_VINES: VineConfig[] = [
  { x: 162, top: 44, length: 245, curve: 18, color: "#153b28", leafColor: "#255e40", leaves: 7 },
  { x: 248, top: 68, length: 290, curve: -16, color: "#113222", leafColor: "#205338", leaves: 8 },
  { x: 356, top: 82, length: 195, curve: 14, color: "#153b28", leafColor: "#276444", leaves: 6 },
  { x: 482, top: 58, length: 165, curve: -12, color: "#17412c", leafColor: "#2c6d4b", leaves: 5 },
  { x: 642, top: 48, length: 130, curve: 12, color: "#153b28", leafColor: "#266043", leaves: 4 },
  { x: 794, top: 56, length: 152, curve: -14, color: "#143826", leafColor: "#255d40", leaves: 5 },
  { x: 966, top: 66, length: 235, curve: 16, color: "#133625", leafColor: "#23593d", leaves: 7 },
  { x: 1094, top: 76, length: 185, curve: -14, color: "#163e2a", leafColor: "#286545", leaves: 6 },
  { x: 1204, top: 64, length: 278, curve: 18, color: "#113121", leafColor: "#1f5137", leaves: 8 },
  { x: 1310, top: 42, length: 235, curve: -18, color: "#102e1f", leafColor: "#1e4e35", leaves: 7 },
];

const IVY_CLUSTERS = [
  // Left foreground trunk creeping ivy
  { x: 96, y: 245, s: 1.0, r: 22 },
  { x: 112, y: 315, s: 1.15, r: -18 },
  { x: 92, y: 392, s: 0.95, r: 28 },
  { x: 118, y: 468, s: 1.2, r: -14 },
  { x: 104, y: 556, s: 1.1, r: 16 },
  { x: 132, y: 632, s: 1.25, r: -22 },
  // Right foreground trunk creeping ivy
  { x: 1348, y: 225, s: 1.05, r: -26 },
  { x: 1328, y: 308, s: 1.15, r: 18 },
  { x: 1342, y: 386, s: 0.98, r: -22 },
  { x: 1316, y: 472, s: 1.22, r: 24 },
  { x: 1330, y: 560, s: 1.08, r: -18 },
  { x: 1296, y: 642, s: 1.26, r: 20 },
];

const FOREST_BUDS = [
  { x: 146, y: 782, r: 3.4, c: "#8ee6b0" },
  { x: 228, y: 760, r: 2.8, c: "#f4d67c" },
  { x: 314, y: 816, r: 3.1, c: "#9ee6b8" },
  { x: 432, y: 842, r: 2.6, c: "#f4d67c" },
  { x: 586, y: 866, r: 2.5, c: "#8ee6b0" },
  { x: 860, y: 862, r: 2.7, c: "#f4d67c" },
  { x: 994, y: 834, r: 3.0, c: "#9ee6b8" },
  { x: 1122, y: 794, r: 3.2, c: "#f4d67c" },
  { x: 1236, y: 774, r: 2.9, c: "#8ee6b0" },
  { x: 1330, y: 804, r: 3.5, c: "#f4d67c" },
  { x: 82, y: 742, r: 3.0, c: "#a4ecc0" },
  { x: 1378, y: 734, r: 3.0, c: "#9ee6b8" },
];

function FernFrond({ x, y, scale, angle, color, highlight }: FernConfig) {
  const pairs = [
    { ty: -28, w: 34, h: 12 },
    { ty: -56, w: 32, h: 11.5 },
    { ty: -84, w: 28, h: 10.5 },
    { ty: -110, w: 23, h: 9.5 },
    { ty: -134, w: 18, h: 8 },
    { ty: -156, w: 13, h: 6.5 },
    { ty: -174, w: 8, h: 5 },
  ];

  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
      <path
        d="M0 0 Q3 -92 0 -192"
        stroke={color}
        strokeWidth="4.2"
        strokeLinecap="round"
        fill="none"
      />
      {pairs.map((p, idx) => (
        <g key={idx} transform={`translate(0 ${p.ty})`}>
          <path
            d={`M0 0 Q${-p.w * 0.55} ${-p.h} ${-p.w} ${-p.h * 0.3} Q${-p.w * 0.5} ${p.h * 0.55} 0 2 Z`}
            fill={color}
          />
          <path
            d={`M0 0 Q${p.w * 0.55} ${-p.h} ${p.w} ${-p.h * 0.3} Q${p.w * 0.5} ${p.h * 0.55} 0 2 Z`}
            fill={highlight ?? color}
            opacity={highlight ? 0.85 : 1}
          />
        </g>
      ))}
      <path d="M0 -180 Q-6 -196 0 -206 Q6 -196 0 -180 Z" fill={highlight ?? color} />
    </g>
  );
}

function HangingVine({ x, top, length, curve, color, leafColor, leaves }: VineConfig) {
  const p0x = x;
  const p0y = top;
  const p1x = x + curve * 1.4;
  const p1y = top + length * 0.5;
  const p2x = x + curve * 0.25;
  const p2y = top + length;

  const leafItems = Array.from({ length: leaves }, (_, i) => {
    const t = (i + 1) / (leaves + 1);
    const inv = 1 - t;
    const lx = inv * inv * p0x + 2 * inv * t * p1x + t * t * p2x;
    const ly = inv * inv * p0y + 2 * inv * t * p1y + t * t * p2y;
    const dir = i % 2 === 0 ? 1 : -1;
    const s = 0.72 + (1 - Math.abs(t - 0.5)) * 0.5;
    return {
      lx: lx.toFixed(1),
      ly: ly.toFixed(1),
      dir,
      s: s.toFixed(2),
    };
  });

  return (
    <g>
      <path
        d={`M${p0x} ${p0y} Q${p1x.toFixed(1)} ${p1y.toFixed(1)} ${p2x.toFixed(1)} ${p2y.toFixed(1)}`}
        stroke={color}
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
      {leafItems.map((l, idx) => (
        <path
          key={idx}
          transform={`translate(${l.lx} ${l.ly}) rotate(${l.dir * 38}) scale(${l.s})`}
          d="M0 0 Q10 -9 22 -2 Q11 9 0 0 Z"
          fill={leafColor}
          opacity="0.92"
        />
      ))}
    </g>
  );
}

function ThreeScene() {
  return (
    <div
      aria-hidden
      className="relative w-full h-[100dvh] overflow-hidden select-none"
      style={{
        background:
          "linear-gradient(180deg, #050f0a 0%, #0b1f16 34%, #153425 68%, #091811 100%)",
        contain: "strict",
      }}
    >
      {/* Distant sunlit clearing mist */}
      <div
        className="ambient-blob-a absolute left-[18%] -top-[14%] w-[68vmax] h-[68vmax] rounded-full opacity-70"
        style={{
          background:
            "radial-gradient(circle, rgba(232,196,104,0.22) 0%, rgba(120,199,150,0.16) 36%, rgba(8,19,14,0) 70%)",
        }}
      />
      <div
        className="ambient-blob-b absolute -left-[18%] top-[10%] w-[70vmax] h-[70vmax] rounded-full opacity-65"
        style={{
          background:
            "radial-gradient(circle, rgba(46,118,80,0.52) 0%, rgba(25,68,46,0.34) 44%, rgba(8,19,14,0) 72%)",
        }}
      />
      <div
        className="ambient-blob-c absolute -right-[14%] bottom-[-16%] w-[74vmax] h-[74vmax] rounded-full opacity-65"
        style={{
          background:
            "radial-gradient(circle, rgba(112,186,141,0.32) 0%, rgba(30,78,53,0.42) 40%, rgba(8,19,14,0) 72%)",
        }}
      />

      {/* Volumetric golden-sage sunbeams filtering through the canopy */}
      <div
        className="forest-sunbeam pointer-events-none absolute -top-[18%] left-[12%] h-[135vh] w-[14vw] min-w-[120px]"
        style={{
          background:
            "linear-gradient(180deg, rgba(244,218,136,0.22) 0%, rgba(154,221,176,0.09) 48%, rgba(8,19,14,0) 86%)",
          animationDelay: "0s",
        }}
      />
      <div
        className="forest-sunbeam pointer-events-none absolute -top-[20%] left-[44%] h-[140vh] w-[20vw] min-w-[180px]"
        style={{
          background:
            "linear-gradient(180deg, rgba(248,226,154,0.24) 0%, rgba(132,208,158,0.11) 52%, rgba(8,19,14,0) 88%)",
          animationDelay: "-4.5s",
          animationDuration: "15s",
        }}
      />
      <div
        className="forest-sunbeam pointer-events-none absolute -top-[16%] left-[72%] h-[130vh] w-[12vw] min-w-[100px]"
        style={{
          background:
            "linear-gradient(180deg, rgba(214,238,186,0.16) 0%, rgba(120,199,150,0.07) 46%, rgba(8,19,14,0) 84%)",
          animationDelay: "-8s",
          animationDuration: "17s",
        }}
      />

      {/* Layered Lost Woods forest: cached as a single static GPU layer */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMax slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
        style={{
          transform: "translateZ(0)",
          contain: "layout style paint",
        }}
      >
        <defs>
          <linearGradient id="forest-fog-low" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1d4934" stopOpacity="0" />
            <stop offset="60%" stopColor="#1c4732" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#07130d" stopOpacity="0.72" />
          </linearGradient>
          <linearGradient id="shrub-highlight-l" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2c6f4d" />
            <stop offset="55%" stopColor="#163c29" />
            <stop offset="100%" stopColor="#0b2016" />
          </linearGradient>
          <linearGradient id="shrub-mid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#235b3f" />
            <stop offset="58%" stopColor="#102c1e" />
            <stop offset="100%" stopColor="#081710" />
          </linearGradient>
          <linearGradient id="canopy-deep" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#06120c" />
            <stop offset="68%" stopColor="#0e261a" />
            <stop offset="100%" stopColor="#1b4631" />
          </linearGradient>
        </defs>

        {/* Layer 1: Far misty grove trunks & distant shrubbery hills */}
        <g fill="#122d20" opacity="0.62">
          <path d="M125 900 Q138 620 120 340 Q114 210 92 0 L152 0 Q168 200 172 360 Q186 640 198 900 Z" />
          <path d="M318 900 Q328 600 310 300 Q306 160 282 0 L334 0 Q352 175 358 340 Q376 620 388 900 Z" />
          <path d="M510 900 Q522 650 514 400 Q510 210 492 0 L536 0 Q546 210 554 410 Q568 650 578 900 Z" />
          <path d="M842 900 Q854 640 868 380 Q876 190 894 0 L938 0 Q926 210 918 400 Q906 660 898 900 Z" />
          <path d="M1052 900 Q1066 610 1078 330 Q1086 165 1108 0 L1158 0 Q1138 190 1126 360 Q1112 630 1098 900 Z" />
          <path d="M1248 900 Q1260 640 1278 360 Q1286 185 1308 0 L1356 0 Q1336 205 1326 390 Q1312 660 1300 900 Z" />
          {/* Soft distant foliage bank across horizon */}
          <path d="M0 900 L0 640 C42 608 86 612 122 642 C164 590 226 594 268 638 C312 612 372 622 406 660 C464 624 522 640 564 676 C622 652 686 662 732 690 C786 658 846 650 904 680 C954 640 1018 634 1068 664 C1122 614 1188 612 1236 644 C1282 598 1344 598 1392 632 C1414 620 1428 622 1440 628 L1440 900 Z" />
        </g>

        {/* Soft rolling ground fog separating far and mid forest */}
        <rect x="0" y="340" width="1440" height="560" fill="url(#forest-fog-low)" />

        {/* Layer 2: Mid gnarled trunks, leafy crowns & hanging canopy vines */}
        <g fill="#0c1e16" opacity="0.82">
          <path d="M198 900 Q222 680 202 430 Q186 240 128 0 L226 0 Q268 180 296 290 Q352 210 448 110 Q382 225 322 332 Q272 420 282 590 Q292 750 318 900 Z" />
          <path d="M1112 900 Q1136 700 1152 470 Q1166 280 1208 0 L1292 0 Q1246 210 1226 340 Q1210 460 1220 660 Q1228 790 1252 900 Z" />
          <path d="M1146 310 Q1068 232 942 152 Q1038 242 1142 355 Z" />
        </g>

        {/* Hanging leafy vines draping down from the upper canopy */}
        <g opacity="0.86">
          {HANGING_VINES.map((vine, idx) => (
            <HangingVine key={idx} {...vine} />
          ))}
        </g>

        {/* Overhead dense leafy canopy clusters framing the upper clearing */}
        <g fill="url(#canopy-deep)" opacity="0.9">
          <circle cx="90" cy="40" r="110" />
          <circle cx="215" cy="22" r="95" />
          <circle cx="350" cy="48" r="88" />
          <circle cx="485" cy="18" r="78" />
          <circle cx="615" cy="10" r="68" />
          <circle cx="765" cy="8" r="66" />
          <circle cx="910" cy="26" r="82" />
          <circle cx="1065" cy="36" r="92" />
          <circle cx="1210" cy="22" r="102" />
          <circle cx="1365" cy="46" r="118" />
          {/* Rim-lit emerald underside tufts */}
          <path
            d="M0 108 C56 144 128 142 178 106 C232 148 310 146 364 108 C422 136 488 128 538 92 C594 114 660 110 712 82 C770 108 836 106 894 84 C956 128 1028 134 1090 106 C1154 148 1236 150 1296 114 C1352 148 1404 146 1440 128 L1440 0 L0 0 Z"
            fill="#0b1f15"
            opacity="0.72"
          />
        </g>

        {/* Layer 3: Midground lush bushes & layered shrubbery banks */}
        <g opacity="0.92">
          {/* Left mid bush bank */}
          <path
            fill="url(#shrub-highlight-l)"
            d="M0 900 L0 560 C34 532 82 542 108 576 C148 536 218 544 252 596 C296 574 348 594 374 636 C418 626 462 652 478 698 C516 692 558 716 572 758 C606 762 638 784 652 822 L652 900 Z"
          />
          {/* Right mid bush bank */}
          <path
            fill="url(#shrub-highlight-l)"
            d="M1440 900 L1440 548 C1400 520 1348 532 1318 572 C1276 530 1206 544 1170 598 C1126 578 1072 600 1044 646 C996 636 952 664 934 712 C892 706 850 734 834 778 C802 782 770 802 756 838 L756 900 Z"
          />
          {/* Low center shrub ridge */}
          <path
            fill="url(#shrub-mid)"
            d="M420 900 C446 828 504 794 568 814 C606 774 676 774 716 812 C758 780 826 782 864 818 C920 794 982 824 1012 900 Z"
          />
        </g>

        {/* Subtle mid fern fronds popping out above the bushes */}
        <g opacity="0.92">
          {MID_FERNS.map((fern, idx) => (
            <FernFrond key={idx} {...fern} />
          ))}
        </g>

        {/* Delicate glowing forest flower buds nestled in the shrubbery */}
        <g opacity="0.88">
          {FOREST_BUDS.map((bud, idx) => (
            <g key={idx}>
              <circle cx={bud.x} cy={bud.y} r={bud.r * 2.6} fill={bud.c} opacity="0.22" />
              <circle cx={bud.x} cy={bud.y} r={bud.r} fill={bud.c} />
            </g>
          ))}
        </g>

        {/* Layer 4: Near foreground ancient trunks & dense bush mounds */}
        <g fill="#06120c" opacity="0.95">
          <path d="M0 0 L108 0 Q92 175 112 360 Q134 590 162 900 L0 900 Z" />
          <path d="M1440 0 L1338 0 Q1352 190 1326 390 Q1298 620 1268 900 L1440 900 Z" />
        </g>

        {/* Creeping ivy leaves climbing the foreground trunks */}
        <g fill="#1c4c34" opacity="0.92">
          {IVY_CLUSTERS.map((ivy, idx) => (
            <g key={idx} transform={`translate(${ivy.x} ${ivy.y}) rotate(${ivy.r}) scale(${ivy.s})`}>
              <path d="M0 0 C-14 -8 -18 -26 -2 -34 C12 -26 16 -10 0 0 Z" fill="#18432d" />
              <path d="M2 2 C16 -10 34 -8 38 8 C24 18 10 14 2 2 Z" fill="#286446" />
              <path d="M-2 2 C-18 -4 -30 8 -26 24 C-12 24 -2 14 -2 2 Z" fill="#1f5338" />
            </g>
          ))}
        </g>

        {/* Foreground rich rounded shrubs & mossy floor along the entire bottom */}
        <g>
          <path
            fill="#071710"
            d="M0 900 L0 650 C36 626 88 638 118 672 C162 632 232 646 266 698 C312 686 360 714 382 758 C432 752 478 784 494 832 C540 818 594 838 618 874 C670 842 742 842 794 872 C846 836 914 824 962 848 C992 792 1044 762 1096 768 C1128 712 1182 686 1232 700 C1268 646 1336 632 1380 670 C1408 642 1428 636 1440 644 L1440 900 Z"
          />
          {/* Subtle top-rim leafy highlights along foreground shrubs */}
          <path
            fill="none"
            stroke="#245d40"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.55"
            d="M12 652 C48 632 90 642 116 670 M142 666 C182 636 232 650 264 694 M286 696 C322 688 358 714 378 750 M1064 762 C1100 720 1152 694 1206 700 M1254 686 C1292 646 1344 638 1378 668"
          />
        </g>

        {/* Crisp foreground fern silhouettes */}
        <g>
          {FOREGROUND_FERNS.map((fern, idx) => (
            <FernFrond key={idx} {...fern} />
          ))}
        </g>
      </svg>

      {/* Organic twilight-tinted corner botanical clusters for extra leaf texture */}
      <img
        src="/images/plant2.png"
        alt=""
        aria-hidden="true"
        decoding="async"
        className="pointer-events-none absolute -bottom-8 -left-6 w-40 sm:w-52 lg:w-60 opacity-45 brightness-[0.38] saturate-[0.9] -scale-x-100 select-none"
        style={{ transform: "translateZ(0)" }}
      />
      <img
        src="/images/plant1.png"
        alt=""
        aria-hidden="true"
        decoding="async"
        className="pointer-events-none absolute -bottom-10 -right-8 w-44 sm:w-56 lg:w-64 opacity-45 brightness-[0.38] saturate-[0.9] select-none"
        style={{ transform: "translateZ(0)" }}
      />

      {/* Low horizontal woodland mist layer */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[34vh]"
        style={{
          background:
            "linear-gradient(180deg, rgba(8,19,14,0) 0%, rgba(28,72,50,0.22) 52%, rgba(6,16,11,0.62) 100%)",
        }}
      />

      {/* Drifting Lost Woods fireflies / fairy motes (radial-gradient avoids expensive box-shadow repaints) */}
      {FIREFLIES.map((f, i) => (
        <span
          key={i}
          className="forest-firefly pointer-events-none absolute rounded-full"
          style={{
            left: f.left,
            top: f.top,
            width: `${f.size * 5.5}px`,
            height: `${f.size * 5.5}px`,
            background: `radial-gradient(circle, ${f.color} 0%, ${f.color}b3 18%, ${f.color}33 48%, rgba(0,0,0,0) 72%)`,
            animationDelay: f.delay,
            animationDuration: f.duration,
          }}
        />
      ))}

      {/* Subtle canopy vignette so cards and avatar stay crisply legible */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 78% 72% at 50% 48%, rgba(8,19,14,0) 40%, rgba(4,10,7,0.56) 100%)",
        }}
      />
    </div>
  );
}

export default memo(ThreeScene);
