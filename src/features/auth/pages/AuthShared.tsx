import React from "react";

import { Card, ThemeToggle } from "@/shared/components";
import { Logo } from "@/shared/components/Logo.tsx";

export const AuthShell: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="auth-screen min-h-screen flex flex-col items-center justify-center bg-canvas px-4 py-10 relative">
    <div className="fixed top-4 right-4 z-20">
      <ThemeToggle compact />
    </div>

    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden"
      style={{
        backgroundImage: "radial-gradient(circle at 50% 0%, rgb(var(--ih-primary) / 0.08), transparent 55%)",
      }}
    />

    <Card className="w-full max-w-md p-6 sm:p-8 shadow-ih-lg relative z-10">
      <div className="text-center mb-7">
        <div className="flex justify-center mb-4">
          <div className="w-14 h-14 rounded-2xl bg-surface-muted border border-line flex items-center justify-center shadow-ih-xs">
            <Logo className="w-9 h-9" />
          </div>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          Item<span className="text-primary-text">Hub</span>
        </h1>
        <p className="text-xs text-ink-secondary mt-1.5">{subtitle}</p>
        <h2 className="sr-only">{title}</h2>
      </div>
      {children}
    </Card>
  </div>
);

export function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M5.266 9.765A7.077 7.077 0 0 1 12 4.909c1.69 0 3.218.6 4.418 1.582L19.91 3C17.782 1.145 15.055 0 12 0 7.33 0 3.357 2.72 1.486 6.678l3.78 3.087Z"
      />
      <path
        fill="#4285F4"
        d="M23.49 12.275c0-.818-.073-1.609-.21-2.373H12v4.491h6.445a5.509 5.509 0 0 1-2.39 3.614l3.714 2.877c2.173-2.005 3.431-4.955 3.431-8.609Z"
      />
      <path
        fill="#FBBC05"
        d="M5.266 14.235 1.486 17.32A11.947 11.947 0 0 0 12 24c3.086 0 5.823-1.023 7.845-2.773l-3.714-2.877a7.127 7.127 0 0 1-4.131 1.159c-3.13 0-5.836-2.136-6.734-5.274Z"
      />
      <path
        fill="#34A853"
        d="M1.486 6.678A11.954 11.954 0 0 0 0 12c0 1.9.445 3.705 1.236 5.32l4.03-3.085A7.05 7.05 0 0 1 4.91 12c0-1.023.218-2 .61-2.886L1.486 6.678Z"
      />
    </svg>
  );
}
