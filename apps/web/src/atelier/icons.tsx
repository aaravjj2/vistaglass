import type { SVGProps } from "react";

// The Round 09 surfaces used lucide icons. The standalone app does not depend on
// lucide-react, so the handful that the pavilion needs live here as plain strokes.
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Stroke({ size = 18, children, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const RotateCcw = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M3 3v6h6" />
    <path d="M3.5 9a9 9 0 1 0 2.1-4.6L3 7" />
  </Stroke>
);

export const RotateCw = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M21 3v6h-6" />
    <path d="M20.5 9a9 9 0 1 1-2.1-4.6L21 7" />
  </Stroke>
);

export const Rotate3d = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M3 12a6 9 0 1 0 18 0 6 9 0 1 0-18 0" />
    <path d="M3 12h18" />
    <path d="M12 3a9 6 0 0 1 0 18" />
    <path d="M12 3a9 6 0 0 0 0 18" />
  </Stroke>
);

export const Focus = (props: IconProps) => (
  <Stroke {...props}>
    <circle cx="12" cy="12" r="2.4" />
    <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
  </Stroke>
);

export const Sun = (props: IconProps) => (
  <Stroke {...props}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Stroke>
);

export const MoonStar = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
  </Stroke>
);

export const Play = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M7 4.5 19 12 7 19.5Z" />
  </Stroke>
);

export const Pause = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M8 4.5v15M16 4.5v15" />
  </Stroke>
);

export const Film = (props: IconProps) => (
  <Stroke {...props}>
    <rect x="2.5" y="4.5" width="19" height="15" rx="1" />
    <path d="M7 4.5v15M17 4.5v15M2.5 12h19M2.5 8h4.5M2.5 16h4.5M17 8h4.5M17 16h4.5" />
  </Stroke>
);

export const Box = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M12 2.8 21 7.4v9.2L12 21.2 3 16.6V7.4Z" />
    <path d="M3 7.4 12 12l9-4.6M12 12v9.2" />
  </Stroke>
);

export const Maximize2 = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
  </Stroke>
);

export const Minimize2 = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />
  </Stroke>
);

export const X = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Stroke>
);

export const ArrowUpRight = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M7 17 17 7M9 7h8v8" />
  </Stroke>
);

export const Alert = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M12 3.5 22 20H2Z" />
    <path d="M12 9v5M12 17.2v.1" />
  </Stroke>
);

export const Sparkle = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6Z" />
  </Stroke>
);

export const MapPin = (props: IconProps) => (
  <Stroke {...props}>
    <path d="M12 21s6-5.4 6-10.5a6 6 0 1 0-12 0C6 15.6 12 21 12 21Z" />
    <circle cx="12" cy="10.5" r="2.2" />
  </Stroke>
);
