import { useReducedMotion } from "framer-motion";
import React from "react";

/**
 * Ícone da aba "IA" da barra de navegação: cubo com check + texto "IA".
 * Animações SMIL do SVG original; ficam estáticas com prefers-reduced-motion.
 */
export const IaTabLogo: React.FC<{ className?: string }> = ({ className = "h-11 w-11" }) => {
  const reduceMotion = useReducedMotion();
  const animate = !reduceMotion;

  return (
    <svg
      viewBox="0 0 96 96"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="ih-ia-tab-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1e3a8a" />
          <stop offset="1" stopColor="#111a33" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="92"
        height="92"
        rx="28"
        fill="url(#ih-ia-tab-bg)"
        stroke="#38bdf8"
        strokeWidth="2.5"
      >
        {animate && (
          <animate
            attributeName="stroke-opacity"
            values="1;.35;1"
            dur="2.4s"
            repeatCount="indefinite"
          />
        )}
      </rect>
      <g>
        {animate && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values="0 0;0 -3;0 0"
            dur="2.4s"
            repeatCount="indefinite"
          />
        )}
        <path d="M48 9 72 23 48 37 24 23Z" fill="#38bdf8" />
        <path d="M24 23 48 37V65L24 51Z" fill="#2563eb" />
        <path d="M48 37 72 23V51L48 65Z" fill="#1d4ed8" />
        <path
          d="M53 44 58 49 67 35"
          fill="none"
          stroke="#fff"
          strokeWidth="4"
        />
      </g>
      <text
        x="48"
        y="85"
        textAnchor="middle"
        fontFamily="Inter, Arial, sans-serif"
        fontSize="18"
        fontWeight="700"
        fill="#fff"
      >
        IA
      </text>
    </svg>
  );
};
