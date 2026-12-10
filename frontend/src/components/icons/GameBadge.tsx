import type { CSSProperties } from "react";
import type { GameSlug } from "@/components/layout/GameSwitcher";

interface GameBadgeProps {
  game: GameSlug;
  size?: "small" | "large";
}

const monograms: Record<GameSlug, string> = {
  warzone: "WZ",
  bf6: "BF6",
  apex: "APX",
  fortnite: "FN",
};

const colors: Record<GameSlug, string> = {
  warzone: "#FF6B00",
  bf6: "#00B4D8",
  apex: "#DA292A",
  fortnite: "#3B82F6",
};

export function GameBadge({ game, size = "small" }: GameBadgeProps) {
  const dimensions = size === "large" ? 44 : 30;
  const fontSize = monograms[game].length === 3 ? 12 : 15;

  return (
    <svg
      aria-hidden="true"
      className={`game-badge game-badge-${size}`}
      data-game={game}
      fill="none"
      height={dimensions}
      style={{ color: colors[game] } satisfies CSSProperties}
      viewBox="0 0 44 44"
      width={dimensions}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect
        fill="#12161D"
        height="42"
        rx="8"
        stroke="currentColor"
        strokeOpacity=".7"
        width="42"
        x="1"
        y="1"
      />
      <path d="M8 9h28" stroke="currentColor" strokeOpacity=".55" />
      <text
        dominantBaseline="middle"
        fill="#F3F5F8"
        fontFamily="var(--font-jetbrains-mono), monospace"
        fontSize={fontSize}
        fontWeight="700"
        letterSpacing="-.06em"
        textAnchor="middle"
        x="22"
        y="24"
      >
        {monograms[game]}
      </text>
      <path d="M8 35h9" stroke="currentColor" strokeWidth="2" />
      <circle cx="36" cy="35" fill="currentColor" r="2" />
    </svg>
  );
}
