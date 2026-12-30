import React from "react";

/**
 * Ícones de linha fina (stroke 1.7, sem preenchimento) copiados dos SVGs do
 * design-reference. Aceitam `size` e `className`; a cor vem de `currentColor`.
 */
interface RefIconProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
}

const base = (size = 20) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
});

export const RefHomeIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M4 10l8-6 8 6v10h-5v-6H9v6H4z" />
  </svg>
);

export const RefCubeIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />
  </svg>
);

export const RefSwapIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M5 8h14l-4-4M19 16H5l4 4" />
  </svg>
);

export const RefGridIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M7 4a3 3 0 100 6 3 3 0 000-6zM17 4a3 3 0 100 6 3 3 0 000-6zM7 14a3 3 0 100 6 3 3 0 000-6zM17 14a3 3 0 100 6 3 3 0 000-6z" />
  </svg>
);

export const RefAiIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM8 12l3 3 5-6" />
  </svg>
);

export const RefBackIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

export const RefSearchIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l4 4" />
  </svg>
);

export const RefBellIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M6 16v-5a6 6 0 0112 0v5l1.5 2h-15zM10 21h4" />
  </svg>
);

export const RefLogoutIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M10 4H5v16h5M9 12h11M16 8l4 4-4 4" />
  </svg>
);

export const RefUserIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M12 4a4 4 0 100 8 4 4 0 000-8zM5 21a7 7 0 0114 0" />
  </svg>
);

export const RefUsersIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M9 4a4 4 0 100 8 4 4 0 000-8zM2 21a7 7 0 0114 0M16 4a4 4 0 010 8M18 15a7 7 0 014 6" />
  </svg>
);

export const RefUserCheckIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M10 4a4 4 0 100 8 4 4 0 000-8zM3 21a7 7 0 0113-3M15 19l2 2 4-4" />
  </svg>
);

export const RefSlidersIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M4 8h10M18 8h2M16 6v4M4 16h2M10 16h10M8 14v4" />
  </svg>
);

export const RefShieldIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4" />
  </svg>
);

export const RefLayersIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5" />
  </svg>
);

export const RefNoteIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M4 4h16v10l-6 6H4zM14 20v-6h6" />
  </svg>
);

export const RefChartIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M5 20v-7M12 20V4M19 20v-11" />
  </svg>
);

export const RefFileIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M6 3h8l4 4v14H6zM9 12h6M9 16h6" />
  </svg>
);

export const RefCalcIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" />
  </svg>
);

export const RefClockIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M12 3a9 9 0 110 18M12 7v5l3 2M12 21a9 9 0 010-18" strokeDasharray="2 4" />
  </svg>
);

export const RefChevronRightIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);

export const RefRefreshIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M20 11a8 8 0 00-14-4L4 9M4 4v5h5M4 13a8 8 0 0014 4l2-2M20 20v-5h-5" />
  </svg>
);

export const RefDownloadIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M12 4v12M7 11l5 5 5-5M5 20h14" />
  </svg>
);

export const RefUploadIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M12 20V5M6 11l6-6 6 6" />
  </svg>
);

export const RefSunIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1" />
  </svg>
);

export const RefMoonIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M20 14A8 8 0 0110 4a8 8 0 1010 10z" />
  </svg>
);

export const RefAttachIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M20 11l-8 8a5 5 0 01-7-7l9-9a3 3 0 015 5l-9 9a1 1 0 01-2-2l8-8" />
  </svg>
);

export const RefSendIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M12 20V5M6 11l6-6 6 6" />
  </svg>
);

export const RefPlusIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const RefXIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const RefCircleXIcon: React.FC<RefIconProps> = ({ size, className, strokeWidth }) => (
  <svg {...base(size)} className={className} strokeWidth={strokeWidth ?? 1.7}>
    <path d="M12 3a9 9 0 100 18 9 9 0 000-18zM6 6l12 12" />
  </svg>
);

/** Logo do assistente: cubo em três faces + check, como na referência. */
export const RefAiLogo: React.FC<{ size?: number; className?: string }> = ({ size = 62, className }) => (
  <svg width={size} height={size * 1.1} viewBox="0 0 60 66" className={className} aria-hidden="true" focusable={false}>
    <path d="M30 0l30 17-30 16L0 17z" fill="#38BDF8" />
    <path d="M0 17l30 16v33L0 49z" fill="#2563EB" />
    <path d="M60 17L30 33v33l30-17z" fill="#1D4ED8" />
    <path d="M36 45l6 4 11-16" stroke="#fff" strokeWidth="4" fill="none" />
  </svg>
);
