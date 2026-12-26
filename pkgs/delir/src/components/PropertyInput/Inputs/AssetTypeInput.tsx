import * as Delir from '@delirvfx/core'
import { useEffect, useState } from 'react'
import { SimpleSelect } from '@/components/SimpleSelect'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'

interface Props {
  value: Delir.Values.AssetPointer | null
  assets: readonly Delir.Entity.Asset[]
  /** extensions without `.` prefix */
  accepts: string[]
  onChange: (value: Delir.Values.AssetPointer | null) => void
}

export const AssetTypeInput = ({ assets, value, accepts, onChange }: Props) => {
  const t = useTranslation()
  const assetId = value?.assetId ?? ''
  const [currentId, setId] = useState(assetId)
  const acceptedAssets = assets.filter((asset) => accepts.includes(asset.fileType))

  useEffect(() => setId(assetId), [assetId])

  const handleChange = useEventCallback((id: string) => {
    setId(id)
    onChange(id === '' ? null : new Delir.Values.AssetPointer(id))
  })

  if (acceptedAssets.length === 0) {
    return <SimpleSelect $size="xs" disabled value="" items={[{ label: t('propertyInput.noAssets'), value: '' }]} />
  }

  return (
    <SimpleSelect
      $size="xs"
      value={currentId}
      items={[{ label: '-', value: '' }, ...acceptedAssets.map(({ id, name }) => ({ label: name, value: id }))]}
      onValueChange={handleChange}
    />
  )
}
