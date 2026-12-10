type LogoVariant = "full" | "icon" | "mono" | "lockup";

interface WarxhubLogoProps {
  variant?: LogoVariant;
  className?: string;
  ariaLabel?: string;
}

interface CrossMarkProps {
  color: string;
}

function CrossMark({ color }: CrossMarkProps) {
  return (
    <path
      d="M8 8h24l60 84H68L8 8Zm60 0h24L32 92H8Z"
      fill={color}
    />
  );
}

export function WarxhubLogo({
  variant = "full",
  className,
  ariaLabel,
}: WarxhubLogoProps) {
  if (variant === "full") {
    return (
      <img
        src="/warxhub-logo.png"
        alt="WARxHUB"
        className="h-8 w-auto object-contain sm:h-9"
      />
    );
  }

  const isIcon = variant === "icon";
  const isMonochrome = variant === "mono";
  const isLockup = variant === "lockup";
  const markColor = isMonochrome ? "#F3F5F8" : "#FF6B00";
  const viewBox = isIcon
    ? "0 0 100 100"
    : isLockup
      ? "0 0 410 122"
      : "0 0 410 100";

  return (
    <svg
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
      className={className}
      role={ariaLabel ? "img" : undefined}
      viewBox={viewBox}
      xmlns="http://www.w3.org/2000/svg"
    >
      {ariaLabel ? <title>{ariaLabel}</title> : null}
      <CrossMark color={markColor} />
      {!isIcon ? (
        <>
          <text
            fill="#F3F5F8"
            fontFamily="var(--font-inter), Arial, sans-serif"
            fontSize="46"
            fontWeight="800"
            letterSpacing="-2.5"
            x="105"
            y="66"
          >
            WAR
          </text>
          <text
            fill={isMonochrome ? "#F3F5F8" : "#FF6B00"}
            fontFamily="var(--font-inter), Arial, sans-serif"
            fontSize="50"
            fontWeight="800"
            letterSpacing="-2"
            x="229"
            y="62"
          >
            X
          </text>
          <text
            fill="#F3F5F8"
            fontFamily="var(--font-inter), Arial, sans-serif"
            fontSize="46"
            fontWeight="800"
            letterSpacing="-2.5"
            x="265"
            y="66"
          >
            HUB
          </text>
        </>
      ) : null}
      {isLockup ? (
        <text
          fill="#94A3B8"
          fontFamily="var(--font-jetbrains-mono), monospace"
          fontSize="9"
          fontWeight="500"
          letterSpacing="2.15"
          x="107"
          y="103"
        >
          TACTICAL GAMING ECOSYSTEM
        </text>
      ) : null}
    </svg>
  );
}
