import React from 'react';

export const Logo: React.FC<{ className?: string }> = ({ className = "w-9 h-9" }) => {
  return (
    <svg
      viewBox="20 20 68 68"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      width="100%"
      height="100%"
    >
      {/* Face Superior */}
      <path d="M54 28L78 42L54 56L30 42Z" fill="#00E0FF" />

      {/* Face Esquerda */}
      <path d="M30 42L54 56V84L30 70V42Z" fill="#0066FF" />

      {/* Face Direita */}
      <path d="M78 42L54 56V84L78 70V42Z" fill="#0052CC" />

      {/* Checkmark */}
      <path d="M60 65L66 71L76 57L74 55L66 67L62 63L60 65Z" fill="#FFFFFF" />

      <defs>
        <linearGradient id="grad_top" x1="54" y1="28" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#00E0FF" />
          <stop offset="1" stopColor="#00A3FF" />
        </linearGradient>
        <linearGradient id="grad_left" x1="30" y1="42" x2="54" y2="84" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0066FF" />
          <stop offset="1" stopColor="#0040A0" />
        </linearGradient>
        <linearGradient id="grad_right" x1="78" y1="42" x2="54" y2="84" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0052CC" />
          <stop offset="1" stopColor="#002D70" />
        </linearGradient>
      </defs>
    </svg>
  );
};
