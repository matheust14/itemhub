import { useReducedMotion } from "framer-motion";
import React from "react";

/**
 * Logo animada do ItemHub (cubo com check) usada no item "IA" da navegação.
 * Animações SMIL do SVG original; viram estáticas com prefers-reduced-motion.
 */
export const AiCubeLogo: React.FC<{ className?: string }> = ({ className = "h-6 w-6" }) => {
  const reduceMotion = useReducedMotion();
  const animate = !reduceMotion;

  return (
    <svg
      viewBox="0 0 271 283"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="271" height="283" rx="30" fill="#111a33" />
      <ellipse cx="134.5" cy="266" rx="62" ry="7" fill="#050a18">
        {animate && (
          <animate attributeName="rx" values="62;46;62" dur="2s" repeatCount="indefinite" />
        )}
      </ellipse>
      <g>
        {animate && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values="0 0;0 -10;0 0"
            dur="2s"
            repeatCount="indefinite"
          />
        )}
        <path d="M134.5 61.5 214 107.5 134.5 154 55 107.5Z" fill="#38bdf8">
          {animate && (
            <>
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0 -45;0 -45;0 0;0 0;0 -45"
                keyTimes="0;0;0.2;0.9;1"
                dur="4s"
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0;0;1;1;0"
                keyTimes="0;0;0.2;0.9;1"
                dur="4s"
                repeatCount="indefinite"
              />
            </>
          )}
        </path>
        <path d="M55 107.5 134.5 154V246.5L55 200.5Z" fill="#2563eb">
          {animate && (
            <>
              <animateTransform
                attributeName="transform"
                type="translate"
                values="-40 24;-40 24;0 0;0 0;-40 24"
                keyTimes="0;0.05;0.25;0.9;1"
                dur="4s"
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0;0;1;1;0"
                keyTimes="0;0.05;0.25;0.9;1"
                dur="4s"
                repeatCount="indefinite"
              />
            </>
          )}
        </path>
        <g>
          {animate && (
            <>
              <animateTransform
                attributeName="transform"
                type="translate"
                values="40 24;40 24;0 0;0 0;40 24"
                keyTimes="0;0.1;0.3;0.9;1"
                dur="4s"
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0;0;1;1;0"
                keyTimes="0;0.1;0.3;0.9;1"
                dur="4s"
                repeatCount="indefinite"
              />
            </>
          )}
          <path d="M134.5 154 214 107.5V200.5L134.5 246.5Z" fill="#1d4ed8" />
          <path
            d="M157.5 180.5 174 197 204 153"
            pathLength="100"
            fill="none"
            stroke="#fff"
            strokeWidth="9.5"
            strokeDasharray="100 100"
          >
            {animate && (
              <animate
                attributeName="stroke-dashoffset"
                values="100;100;0;0"
                keyTimes="0;0.32;0.5;1"
                dur="4s"
                repeatCount="indefinite"
              />
            )}
          </path>
        </g>
      </g>
    </svg>
  );
};
