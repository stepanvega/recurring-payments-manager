import React, { useEffect, useRef, useState } from 'react'
import { Icon } from '@/components/common/Icon'

export type SelectOption = {
  value: string
  label: string
}

type SelectFieldProps = {
  id?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  'aria-label'?: string
  className?: string
  compact?: boolean
}

export function SelectField({
  id,
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
  'aria-label': ariaLabel,
  className = '',
  compact = false,
}: SelectFieldProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [highlightIndex, setHighlightIndex] = useState(-1)

  const selected = options.find((opt) => opt.value === value)
  const displayLabel = selected?.label ?? placeholder ?? ''

  const close = () => {
    setOpen(false)
    setHighlightIndex(-1)
  }

  const selectValue = (nextValue: string) => {
    onChange(nextValue)
    close()
  }

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close()
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [open])

  useEffect(() => {
    if (!open) return
    const selectedIndex = options.findIndex((opt) => opt.value === value)
    setHighlightIndex(selectedIndex >= 0 ? selectedIndex : 0)
  }, [open, options, value])

  useEffect(() => {
    if (!open || highlightIndex < 0) return
    const item = listRef.current?.children[highlightIndex] as HTMLElement | undefined
    item?.scrollIntoView({ block: 'nearest' })
  }, [open, highlightIndex])

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (disabled) return

    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        setOpen(true)
      }
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlightIndex((idx) => (idx + 1 >= options.length ? 0 : idx + 1))
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlightIndex((idx) => (idx - 1 < 0 ? options.length - 1 : idx - 1))
      return
    }

    if (event.key === 'Home') {
      event.preventDefault()
      setHighlightIndex(0)
      return
    }

    if (event.key === 'End') {
      event.preventDefault()
      setHighlightIndex(options.length - 1)
      return
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const option = options[highlightIndex]
      if (option) selectValue(option.value)
    }
  }

  const triggerPadding = compact ? 'px-3 py-2 text-sm' : 'px-4 py-2.5 text-sm'
  const triggerClass = [
    'flex w-full items-center justify-between gap-2 rounded-xl border-0 bg-slate-800/50 text-left text-slate-100 ring-1 ring-slate-700 transition',
    'focus:outline-none focus:ring-2 focus:ring-slate-500',
    disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-slate-800/70',
    open ? 'ring-2 ring-slate-500' : '',
    triggerPadding,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div ref={rootRef} className={`relative w-full ${className}`.trim()}>
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={triggerClass}
        onClick={() => {
          if (disabled) return
          setOpen((prev) => !prev)
        }}
        onKeyDown={handleKeyDown}
      >
        <span className={`min-w-0 flex-1 truncate ${selected ? 'text-slate-100' : 'text-slate-500'}`}>
          {displayLabel}
        </span>
        <Icon name={open ? 'expand_less' : 'expand_more'} size={20} className="shrink-0 text-slate-400" />
      </button>

      {open && !disabled && (
        <ul
          ref={listRef}
          role="listbox"
          aria-labelledby={id}
          aria-label={ariaLabel}
          className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-slate-700/80 bg-slate-900 py-1 shadow-xl ring-1 ring-slate-800/80"
        >
          {options.map((option, index) => {
            const isSelected = option.value === value
            const isHighlighted = index === highlightIndex
            return (
              <li
                key={option.value}
                role="option"
                aria-selected={isSelected}
                className={[
                  'cursor-pointer px-3 py-2 text-sm transition',
                  isHighlighted ? 'bg-slate-800 text-slate-50' : 'text-slate-200',
                  isSelected ? 'font-medium' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onMouseEnter={() => setHighlightIndex(index)}
                onClick={() => selectValue(option.value)}
              >
                {option.label}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
