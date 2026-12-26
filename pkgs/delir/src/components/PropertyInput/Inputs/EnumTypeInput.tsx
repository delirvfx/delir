import { useEffect, useState } from 'react'
import { SimpleSelect } from '@/components/SimpleSelect'
import { useEventCallback } from '@/utils/hooks'

interface Props {
  value: string
  items: string[]
  onChange: (value: string) => void
}

export const EnumTypeInput = ({ value, items, onChange }: Props) => {
  const [currentValue, setValue] = useState(value)

  useEffect(() => setValue(value), [value])

  const handleChange = useEventCallback((value: string) => {
    setValue(value)
    onChange(value)
  })

  return (
    <SimpleSelect
      $size="xs"
      value={currentValue}
      items={items.map((item) => ({ label: item, value: item }))}
      onValueChange={handleChange}
    />
  )
}
