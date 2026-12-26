import type * as Delir from '@delirvfx/core'
import { useEventCallback } from '@/utils/hooks'
import { AssetTypeInput } from './Inputs/AssetTypeInput'
import { BoolTypeInput } from './Inputs/BoolTypeInput'
import { ColorTypeInput } from './Inputs/ColorTypeInput'
import { EnumTypeInput } from './Inputs/EnumTypeInput'
import { NumberTypeInput } from './Inputs/NumberTypeInput'
import { StringTypeInput } from './Inputs/StringTypeInput'

interface Props {
  assets: ReadonlyArray<Delir.Entity.Asset> | null
  descriptor: Delir.AnyParameterTypeDescriptor
  value: Delir.Entity.KeyframeValueTypes
  onChange: (desc: Delir.AnyParameterTypeDescriptor, value: Delir.Entity.KeyframeValueTypes) => void
}

export const PropertyInput = ({ assets, descriptor, value, onChange }: Props) => {
  const handleChange = useEventCallback((value: Delir.Entity.KeyframeValueTypes) => {
    onChange(descriptor, value)
  })

  switch (descriptor.type) {
    case 'COLOR_RGB':
    case 'COLOR_RGBA':
      return (
        <ColorTypeInput
          value={value as Delir.Values.ColorRGB | Delir.Values.ColorRGBA}
          alpha={descriptor.type === 'COLOR_RGBA'}
          onChange={handleChange}
        />
      )

    case 'BOOL':
      return <BoolTypeInput value={value as boolean} onChange={handleChange} />

    case 'FLOAT':
    case 'NUMBER':
      return <NumberTypeInput value={value as number} float={descriptor.type === 'FLOAT'} onChange={handleChange} />

    case 'STRING':
      return <StringTypeInput value={value as string} onChange={handleChange} />

    case 'ENUM':
      return <EnumTypeInput items={descriptor.selection} value={value as string} onChange={handleChange} />

    case 'ASSET':
      return (
        <AssetTypeInput
          value={value as Delir.Values.AssetPointer | null}
          assets={assets ?? []}
          accepts={descriptor.extensions}
          onChange={handleChange}
        />
      )

    default:
      return null
  }
}
