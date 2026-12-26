import type { AssetReference, ParamValue, RGB, RGBA } from '@delirvfx/core2/document'
import type { AnyParameterTypeDescriptor } from '@delirvfx/core2/params'
import { memo } from 'react'
import { AssetTypeInput } from './Inputs/AssetTypeInput'
import { BoolTypeInput } from './Inputs/BoolTypeInput'
import { ColorTypeInput } from './Inputs/ColorTypeInput'
import { EnumTypeInput } from './Inputs/EnumTypeInput'
import { NumberTypeInput } from './Inputs/NumberTypeInput'
import { StringTypeInput } from './Inputs/StringTypeInput'

interface Props {
  descriptor: AnyParameterTypeDescriptor
  value: ParamValue
  /** Called once for each edit, so that an edit becomes one step of the undo history */
  onChange: (value: ParamValue) => void
}

/** Input for a value of a parameter. Memoized because the value is calculated on every frame while playing. */
export const PropertyInput = memo(PropertyInputRoot)

function PropertyInputRoot({ descriptor, value, onChange }: Props) {
  switch (descriptor.type) {
    case 'COLOR_RGB':
    case 'COLOR_RGBA':
      return <ColorTypeInput value={value as RGB | RGBA} alpha={descriptor.type === 'COLOR_RGBA'} onChange={onChange} />

    case 'BOOL':
      return <BoolTypeInput value={value as boolean} onChange={onChange} />

    case 'FLOAT':
    case 'NUMBER':
      return <NumberTypeInput value={value as number} float={descriptor.type === 'FLOAT'} onChange={onChange} />

    case 'STRING':
      return <StringTypeInput value={value as string} onChange={onChange} />

    case 'ENUM':
      return <EnumTypeInput items={descriptor.selection} value={value as string} onChange={onChange} />

    case 'ASSET':
      return (
        <AssetTypeInput value={value as AssetReference | null} accepts={descriptor.extensions} onChange={onChange} />
      )

    default:
      return null
  }
}
