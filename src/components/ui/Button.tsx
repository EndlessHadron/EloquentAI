import type { ButtonHTMLAttributes } from 'react'
import { Loader2 } from 'lucide-react'

const BASE_STYLES =
  'inline-flex items-center justify-center rounded-lg font-medium transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed'
const SIZE_STYLES = 'px-4 py-2 text-sm'
const VARIANT_STYLES = {
  success: 'bg-[#4CA37D] text-white hover:bg-[#3d8566] focus:ring-[#4CA37D]',
  ghost: 'bg-transparent text-gray-600 hover:bg-gray-100 hover:text-gray-900',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant: keyof typeof VARIANT_STYLES
  isLoading?: boolean
}

export function Button({
  children,
  variant,
  isLoading = false,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={`${BASE_STYLES} ${SIZE_STYLES} ${VARIANT_STYLES[variant]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
      {children}
    </button>
  )
}
