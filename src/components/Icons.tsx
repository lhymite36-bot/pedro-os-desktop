import React from "react";

export const WaterDropLogo: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <defs>
      <linearGradient id="dropGrad" x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#a5f3fc" />
        <stop offset="55%" stopColor="#38bdf8" />
        <stop offset="100%" stopColor="#0284c7" />
      </linearGradient>
    </defs>
    <path
      d="M12 2.4C12 2.4 5.2 10.1 5.2 14.8C5.2 18.6 8.2 21.6 12 21.6C15.8 21.6 18.8 18.6 18.8 14.8C18.8 10.1 12 2.4 12 2.4Z"
      fill="url(#dropGrad)"
    />
    <ellipse cx="9.6" cy="14.5" rx="1.6" ry="2.8" fill="rgba(255,255,255,0.58)" transform="rotate(-14 9.6 14.5)" />
  </svg>
);

export const LearningIcon: React.FC<{ size?: number }> = ({ size = 30 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path
      d="M4.5 7.5C4.5 6.4 5.4 5.5 6.5 5.5H12.5C14.4 5.5 16 7.1 16 9V25.5C16 24.4 14.9 23.5 13.5 23.5H6.5C5.4 23.5 4.5 22.6 4.5 21.5V7.5Z"
      fill="rgba(240,249,255,0.92)"
    />
    <path
      d="M27.5 7.5C27.5 6.4 26.6 5.5 25.5 5.5H19.5C17.6 5.5 16 7.1 16 9V25.5C16 24.4 17.1 23.5 18.5 23.5H25.5C26.6 23.5 27.5 22.6 27.5 21.5V7.5Z"
      fill="rgba(203,213,225,0.88)"
    />
    <path d="M16 9V25.5" stroke="rgba(15,23,42,0.45)" strokeWidth="1.5" />
  </svg>
);

export const GamesIcon: React.FC<{ size?: number }> = ({ size = 30 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path
      d="M9.8 9.5H22.2C25.5 9.5 28 12.1 28.4 15.5L29 21.2C29.3 23.8 27.2 25.6 24.9 24.6L21.5 22.6C20.9 22.2 20.1 22 19.4 22H12.6C11.9 22 11.1 22.2 10.5 22.6L7.1 24.6C4.8 25.6 2.7 23.8 3 21.2L3.6 15.5C4 12.1 6.5 9.5 9.8 9.5Z"
      fill="rgba(235,244,255,0.92)"
    />
    <path d="M10.5 13.5V18.5M8 16H13" stroke="#0f172a" strokeWidth="2.1" strokeLinecap="round" />
    <circle cx="21.5" cy="14.5" r="1.35" fill="#0f172a" />
    <circle cx="24" cy="17" r="1.35" fill="#0f172a" />
    <circle cx="19" cy="17" r="1.35" fill="#0f172a" />
  </svg>
);

export const AiIcon: React.FC<{ size?: number }> = ({ size = 30 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path
      d="M15.3 7.5C15.3 5.8 13.9 4.5 12.2 4.5C10.9 4.5 9.8 5.3 9.3 6.5C7.6 6.7 6.3 8.1 6.3 9.9C6.3 10.7 6.6 11.5 7.1 12.1C5.9 12.9 5.2 14.3 5.2 15.8C5.2 17.6 6.3 19.1 7.9 19.8C7.7 20.4 7.6 21 7.8 21.7C8.2 23.4 9.8 24.6 11.6 24.5C12.2 25.8 13.5 26.7 15.1 26.7H15.3V7.5Z"
      stroke="rgba(226,238,255,0.92)"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16.7 7.5C16.7 5.8 18.1 4.5 19.8 4.5C21.1 4.5 22.2 5.3 22.7 6.5C24.4 6.7 25.7 8.1 25.7 9.9C25.7 10.7 25.4 11.5 24.9 12.1C26.1 12.9 26.8 14.3 26.8 15.8C26.8 17.6 25.7 19.1 24.1 19.8C24.3 20.4 24.4 21 24.2 21.7C23.8 23.4 22.2 24.6 20.4 24.5C19.8 25.8 18.5 26.7 16.9 26.7H16.7V7.5Z"
      stroke="rgba(226,238,255,0.92)"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M11 11.5C12.2 12.1 12.8 13.2 12.5 14.5M21 11.5C19.8 12.1 19.2 13.2 19.5 14.5M10.5 18.5C11.8 18.2 12.8 19 13 20.3M21.5 18.5C20.2 18.2 19.2 19 19 20.3" stroke="rgba(125,211,252,0.85)" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const PhotosIcon: React.FC<{ size?: number }> = ({ size = 30 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    {[
      { rot: 0, fill: "#fb923c" },
      { rot: 45, fill: "#facc15" },
      { rot: 90, fill: "#4ade80" },
      { rot: 135, fill: "#2dd4bf" },
      { rot: 180, fill: "#38bdf8" },
      { rot: 225, fill: "#818cf8" },
      { rot: 270, fill: "#c084fc" },
      { rot: 315, fill: "#f472b6" },
    ].map((p) => (
      <ellipse
        key={p.rot}
        cx="16"
        cy="9.2"
        rx="3.2"
        ry="5.6"
        fill={p.fill}
        fillOpacity="0.9"
        transform={`rotate(${p.rot} 16 16)`}
      />
    ))}
    <circle cx="16" cy="16" r="2.2" fill="rgba(255,255,255,0.85)" />
  </svg>
);

export const AiOrbAvatar: React.FC<{ size?: number; pulsing?: boolean }> = ({ size = 34, pulsing = false }) => (
  <div className={`ai-orb ${pulsing ? "ai-orb--pulse" : ""}`} style={{ width: size, height: size }}>
    <div className="ai-orb-core" />
  </div>
);

export const CloseIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

export const PowerIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M12 2v10" />
    <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
  </svg>
);

export const GearIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z" />
  </svg>
);

export const SendIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 2L11 13" />
    <path d="M22 2L15 22l-4-9-9-4 20-7z" />
  </svg>
);

export const HeartIcon: React.FC<{ filled?: boolean; size?: number }> = ({ filled = false, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "#f43f5e" : "none"} stroke={filled ? "#f43f5e" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
  </svg>
);

export const PlusIcon: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
