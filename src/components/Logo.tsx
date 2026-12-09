import React from "react";

import { designTokens } from "../theme/tokens.js";

export const Logo: React.FC<{ className?: string }> = ({ className = "w-9 h-9" }) => {
  const { markTop, markLeft, markRight, markCheck } = designTokens.brand;
  return (
    <svg
      viewBox="20 20 68 68"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      width="100%"
      height="100%"
      aria-hidden="true"
    >
      <path d="M54 28L78 42L54 56L30 42Z" fill={markTop} />
      <path d="M30 42L54 56V84L30 70V42Z" fill={markLeft} />
      <path d="M78 42L54 56V84L78 70V42Z" fill={markRight} />
      <path d="M60 65L66 71L76 57L74 55L66 67L62 63L60 65Z" fill={markCheck} />
    </svg>
  );
};
