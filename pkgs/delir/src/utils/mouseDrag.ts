export interface MouseMovement {
  x: number
  y: number
}

const DRAG_THRESHOLD_PX = 3

/** Follow the pointer until the button is released, telling a click from a drag */
export const trackMouseDrag = (
  { clientX, clientY }: { clientX: number; clientY: number },
  {
    onMove,
    onEnd,
    onClick,
  }: {
    onMove: (movement: MouseMovement, e: MouseEvent) => void
    onEnd: (movement: MouseMovement, e: MouseEvent) => void
    onClick?: (e: MouseEvent) => void
  },
) => {
  let isDragging = false

  const calcMovement = (e: MouseEvent): MouseMovement => ({ x: e.clientX - clientX, y: e.clientY - clientY })

  const handleMouseMove = (e: MouseEvent) => {
    const movement = calcMovement(e)
    isDragging ||= Math.hypot(movement.x, movement.y) >= DRAG_THRESHOLD_PX
    if (isDragging) onMove(movement, e)
  }

  const handleMouseUp = (e: MouseEvent) => {
    window.removeEventListener('mousemove', handleMouseMove)
    window.removeEventListener('mouseup', handleMouseUp)

    if (isDragging) onEnd(calcMovement(e), e)
    else onClick?.(e)
  }

  window.addEventListener('mousemove', handleMouseMove)
  window.addEventListener('mouseup', handleMouseUp)
}
