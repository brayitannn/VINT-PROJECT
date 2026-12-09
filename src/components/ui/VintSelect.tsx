"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { ChevronDown, Check } from "lucide-react"

interface VintSelectProps {
  id?: string
  ariaLabelledBy?: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  placeholder?: string
}

const GAP = 6
const VIEWPORT_MARGIN = 12
const MAX_LIST_HEIGHT = 300
const OPTION_HEIGHT = 46

type DropdownPosition = {
  left: number
  width: number
  top?: number
  bottom?: number
  maxHeight: number
  openUpward: boolean
}

export function VintSelect({ id, ariaLabelledBy, value, onChange, options, placeholder = "Selecciona..." }: VintSelectProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [position, setPosition] = React.useState<DropdownPosition | null>(null)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const dropdownRef = React.useRef<HTMLDivElement>(null)

  const selectedOption = options.find(opt => opt.value === value)

  // Calcula dónde dibujar la lista (fuera de cualquier contenedor con overflow: hidden,
  // como los modales) y si debe abrirse hacia arriba o hacia abajo.
  const updatePosition = React.useCallback(() => {
    const trigger = containerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const desired = Math.min(options.length * OPTION_HEIGHT + 12, MAX_LIST_HEIGHT)
    const spaceBelow = window.innerHeight - rect.bottom - GAP - VIEWPORT_MARGIN
    const spaceAbove = rect.top - GAP - VIEWPORT_MARGIN
    const openUpward = spaceBelow < desired && spaceAbove > spaceBelow
    const available = openUpward ? spaceAbove : spaceBelow

    setPosition({
      left: rect.left,
      width: rect.width,
      openUpward,
      maxHeight: Math.max(Math.min(desired, available), 120),
      ...(openUpward
        ? { bottom: window.innerHeight - rect.top + GAP }
        : { top: rect.bottom + GAP }),
    })
  }, [options.length])

  React.useLayoutEffect(() => {
    if (!isOpen) return
    updatePosition()
    // Reubicar si la página o el modal se desplazan (pero no al hacer scroll dentro de la lista)
    const handleScroll = (event: Event) => {
      if (dropdownRef.current?.contains(event.target as Node)) return
      updatePosition()
    }
    window.addEventListener("resize", updatePosition)
    window.addEventListener("scroll", handleScroll, true)
    return () => {
      window.removeEventListener("resize", updatePosition)
      window.removeEventListener("scroll", handleScroll, true)
    }
  }, [isOpen, updatePosition])

  // Al abrir, mostrar la opción seleccionada dentro de la zona visible de la lista
  const hasPosition = position !== null
  React.useEffect(() => {
    if (!isOpen || !hasPosition) return
    const list = dropdownRef.current
    const selected = list?.querySelector<HTMLElement>("[data-selected='true']")
    if (list && selected) {
      list.scrollTop = selected.offsetTop - list.clientHeight / 2 + selected.offsetHeight / 2
    }
  }, [isOpen, hasPosition])

  React.useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (containerRef.current?.contains(target) || dropdownRef.current?.contains(target)) return
      setIsOpen(false)
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false)
    }
    document.addEventListener("mousedown", handleClickOutside)
    document.addEventListener("keydown", handleKey)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      document.removeEventListener("keydown", handleKey)
    }
  }, [isOpen])

  const dropdown = isOpen && position && (
    <div
      ref={dropdownRef}
      role="listbox"
      className="vint-select-list"
      style={{
        position: "fixed",
        left: position.left,
        width: position.width,
        top: position.top,
        bottom: position.bottom,
        maxHeight: position.maxHeight,
        overflowY: "auto",
        zIndex: 10000,
        borderRadius: "16px",
        border: "1.5px solid color-mix(in srgb, var(--border) 70%, transparent)",
        backgroundColor: "var(--bg-card)",
        boxShadow: "0 12px 32px -6px rgba(0,0,0,0.18)",
        padding: "6px",
        display: "flex",
        flexDirection: "column",
        gap: "2px",
        animation: "vintDropdown 0.18s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        transformOrigin: position.openUpward ? "bottom" : "top",
      }}
    >
      <style>{`
        @keyframes vintDropdown {
          from { opacity: 0; transform: scaleY(0.92); }
          to   { opacity: 1; transform: scaleY(1); }
        }
        .vint-select-list::-webkit-scrollbar { width: 8px; }
        .vint-select-list::-webkit-scrollbar-track { background: transparent; }
        .vint-select-list::-webkit-scrollbar-thumb {
          background: color-mix(in srgb, var(--border) 90%, transparent);
          border-radius: 99px;
          border: 2px solid var(--bg-card);
        }
      `}</style>

      {options.map((option) => {
        const isSelected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="option"
            aria-selected={isSelected}
            data-selected={isSelected}
            onClick={() => {
              onChange(option.value)
              setIsOpen(false)
            }}
            className="w-full flex items-center justify-between transition-colors duration-150"
            style={{
              minHeight: `${OPTION_HEIGHT - 2}px`,
              padding: "10px 14px",
              borderRadius: "12px",
              border: "none",
              fontSize: "15px",
              flexShrink: 0,
              cursor: "pointer",
              color: isSelected ? "var(--accent)" : "var(--text-primary)",
              backgroundColor: isSelected
                ? "color-mix(in srgb, var(--accent) 10%, transparent)"
                : "transparent",
              fontWeight: isSelected ? 600 : 400,
              textAlign: "left",
            }}
            onMouseEnter={e => {
              if (!isSelected)
                e.currentTarget.style.backgroundColor =
                  "color-mix(in srgb, var(--border) 30%, transparent)"
            }}
            onMouseLeave={e => {
              if (!isSelected) e.currentTarget.style.backgroundColor = "transparent"
            }}
          >
            <span>{option.label}</span>
            <Check
              className="w-4 h-4 flex-shrink-0 transition-all duration-150"
              style={{
                color: "var(--accent)",
                opacity: isSelected ? 1 : 0,
                transform: isSelected ? "scale(1)" : "scale(0.5)",
              }}
            />
          </button>
        )
      })}
    </div>
  )

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        id={id}
        aria-labelledby={ariaLabelledBy}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (isOpen) setPosition(null)
          setIsOpen(!isOpen)
        }}
        className="w-full h-[56px] flex items-center justify-between px-5 text-[15px] transition-all duration-200 outline-none"
        style={{
          borderRadius: "16px",
          border: isOpen
            ? "2px solid var(--accent)"
            : "1.5px solid color-mix(in srgb, var(--border) 70%, transparent)",
          backgroundColor: isOpen
            ? "var(--bg-card)"
            : "var(--bg-secondary)",
          color: selectedOption ? "var(--text-primary)" : "var(--text-muted)",
          cursor: "pointer",
          paddingLeft: "20px",
          paddingRight: "20px",
        }}
      >
        <span className="text-[15px]" style={{ opacity: selectedOption ? 1 : 0.65 }}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className="w-4 h-4 flex-shrink-0 transition-transform duration-200"
          style={{
            color: isOpen ? "var(--accent)" : "var(--text-muted)",
            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
          }}
        />
      </button>

      {dropdown && createPortal(dropdown, document.body)}
    </div>
  )
}
