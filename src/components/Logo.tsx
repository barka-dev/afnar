import type { CSSProperties } from "react";

/* The official AFNAR logos (../branding/assets/logo), drawn as a CSS mask so they take
   the current text colour. Brand colour is gold: text-gold-logo on light backgrounds, text-gold-light on dark ones. */
const LOGOS = {
  primary: { src: "/brand/afnar-logo-primary.svg", ratio: "593 / 523" }, // figure + «أفنار»
  secondary: { src: "/brand/afnar-logo-secondary.svg", ratio: "377 / 696" }, // figure alone
};

export default function Logo({
  variant = "primary",
  label,
  className = "",
}: {
  variant?: keyof typeof LOGOS;
  label?: string;
  className?: string;
}) {
  const { src, ratio } = LOGOS[variant];
  const mask = `url(${src}) center / contain no-repeat`;
  const style: CSSProperties = { aspectRatio: ratio, mask, WebkitMask: mask };
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`block bg-current ${className}`}
      style={style}
    />
  );
}
