import { useEffect, useState } from 'react'
import { Checkbox } from '@/components/Checkbox'
import { useEventCallback } from '@/utils/hooks'

interface Props {
  value: boolean
  onChange: (value: boolean) => void
}

export const BoolTypeInput = ({ value, onChange }: Props) => {
  const [currentValue, setValue] = useState(value)

  useEffect(() => setValue(value), [value])

  const handleChange = useEventCallback((checked: boolean) => {
    setValue(checked)
    onChange(checked)
  })

  return <Checkbox checked={!!currentValue} onCheckedChange={handleChange} />
}
