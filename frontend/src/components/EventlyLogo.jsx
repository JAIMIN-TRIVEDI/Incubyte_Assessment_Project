function EventlyLogo({
  variant = "full",
  theme = "dark",
  size = 34,
  className = "",
}) {
  const textColor = theme === "light" ? "#111027" : "#FFFFFF";

  return (
    <span
      className={className}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "10px",
        lineHeight: 1,
      }}
      aria-label={variant === "icon" ? "Evently" : undefined}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <defs>
          <linearGradient
            id="eventlyLogoGrad"
            x1="0"
            y1="0"
            x2="36"
            y2="36"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#6D4AFF" />
            <stop offset="100%" stopColor="#A78BFA" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="10" fill="url(#eventlyLogoGrad)" />
        <path
          d="M10 13.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2.5 2.5 0 0 0 0 5v2a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2v-2a2.5 2.5 0 0 0 0-5v-2Z"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M16 14.5v1.5M16 18.5v1.5M16 22.5v1.5"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      {variant === "full" && (
        <span
          style={{
            fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
            fontWeight: 800,
            fontSize: `${Math.round(size * 0.62)}px`,
            letterSpacing: "-0.03em",
            color: textColor,
          }}
        >
          Evently
        </span>
      )}
    </span>
  );
}

export default EventlyLogo;
