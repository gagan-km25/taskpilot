// Decorative inline icons. All are aria-hidden; interactive controls carry
// their own accessible names.
import type { JSX, SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

function base(props: IconProps): IconProps {
  return {
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    ...props,
  }
}

export function CheckIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

export function PlusIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

export function SearchIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  )
}

export function PencilIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
    </svg>
  )
}

export function TrashIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  )
}

export function CalendarIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  )
}

export function AlertIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="m10.3 3.3-8 14A2 2 0 0 0 4 20.4h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  )
}

export function XIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}

/** Larger line-art illustration for the empty state. */
export function ClipboardIcon(props: IconProps): JSX.Element {
  return (
    <svg
      {...base({ width: 44, height: 44, strokeWidth: 1.5, ...props })}
    >
      <rect x="5" y="4" width="14" height="18" rx="2.5" />
      <path d="M9 4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1H9Z" />
      <path d="m9.5 13 2 2 3.5-4" />
    </svg>
  )
}

/** Brand mark: the same rounded-square check used by the favicon. */
export function LogoMark(props: IconProps): JSX.Element {
  return (
    <svg
      {...base({ width: 20, height: 20, strokeWidth: 2.6, stroke: 'currentColor', ...props })}
    >
      <path d="m4.5 12.5 4.5 4.5L19.5 6" />
    </svg>
  )
}
