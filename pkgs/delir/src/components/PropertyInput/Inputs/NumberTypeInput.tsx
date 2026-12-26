import { useEffect, useState } from 'react'
import { FakeInput } from '@/components/FakeInput'
import { useEventCallback } from '@/utils/hooks'

interface Props {
  value: number
  float: boolean
  onChange: (value: number) => void
}

export const NumberTypeInput = ({ value, float, onChange }: Props) => {
  // Holds the value while scrubbing, because every `onChange` is recorded in the undo history
  const [draft, setDraft] = useState(String(value ?? 0))

  useEffect(() => setDraft(String(value ?? 0)), [value])

  const round = (input: string) => (float ? Math.round(Number(input) * 100) / 100 : Math.round(Number(input)))

  const handleChange = useEventCallback((input: string | undefined) => {
    if (input === undefined) return
    setDraft(String(round(input)))
  })

  const handleCommit = useEventCallback((input: string | undefined) => {
    if (input === undefined) return
    onChange(round(input))
  })

  return (
    <FakeInput
      type="number"
      $size="xs"
      step={1}
      value={draft}
      onChange={handleChange}
      onValueCommitted={handleCommit}
    />
  )
}
