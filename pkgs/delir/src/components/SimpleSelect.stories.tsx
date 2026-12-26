import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { SimpleSelect } from './SimpleSelect'

export default {
  title: 'Components/SimpleSelect',
  render: () => {
    const [value, setValue] = useState('value2')
    return (
      <SimpleSelect
        value={value}
        onValueChange={(value: string | null) => setValue(value!)}
        items={[
          { label: 'selection1', value: 'value' },
          { label: 'selection2', value: 'value2' },
        ]}
      />
    )
  },
} satisfies Meta

export const Normal: StoryObj = {}
