import type { CSSProperties } from 'react'

export type MaterialIconVariant = 'outlined' | 'rounded' | 'sharp'

export type IconProps = {
  /** Material Symbols glyph name (e.g. `payments`, `check_circle`). */
  name: string
  /** Size in px (opsz / font-size). Default 24. */
  size?: number
  /** Filled variant (FILL 1). */
  filled?: boolean
  /** Stroke weight 100–700 (variable font). Default 400. */
  weight?: number
  /** Font style. Default `outlined` (variable woff2 from package). */
  variant?: MaterialIconVariant
  className?: string
  style?: CSSProperties
  /** When the icon is decorative next to visible text. */
  'aria-hidden'?: boolean
}

const variantClass: Record<MaterialIconVariant, string> = {
  outlined: 'material-symbols-outlined',
  rounded: 'material-symbols-rounded',
  sharp: 'material-symbols-sharp',
}

/**
 * Google Material Symbols via `material-symbols` (variable font).
 * @example <Icon name="payments" filled size={24} />
 */
export function Icon({
  name,
  size = 24,
  filled = false,
  weight = 400,
  variant = 'outlined',
  className = '',
  style,
  'aria-hidden': ariaHidden = true,
}: IconProps) {
  const cls = variantClass[variant]
  const variationStyle: CSSProperties = {
    fontSize: size,
    fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' ${weight}, 'GRAD' 0, 'opsz' ${size}`,
    ...style,
  }

  return (
    <span
      className={`${cls} select-none align-middle leading-none ${className}`.trim()}
      style={variationStyle}
      aria-hidden={ariaHidden}
    >
      {name}
    </span>
  )
}
