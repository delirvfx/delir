import type { AssetReference } from '@delirvfx/core2/document'
import { useEffect, useState } from 'react'
import { SimpleSelect } from '@/components/SimpleSelect'
import { useChildIds } from '@/hooks/useChildIds'
import { useEntities } from '@/hooks/useEntities'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'

interface Props {
  value: AssetReference | null
  /** extensions without `.` prefix */
  accepts: string[]
  onChange: (value: AssetReference | null) => void
}

export const AssetTypeInput = ({ value, accepts, onChange }: Props) => {
  const t = useTranslation()
  const assetId = value?.assetId ?? ''
  const [currentId, setId] = useState(assetId)
  const assets = useEntities('assets', useChildIds('assets'))
  const acceptedAssets = assets.filter((asset) => accepts.includes(asset.fileType))

  useEffect(() => setId(assetId), [assetId])

  const handleChange = useEventCallback((id: string) => {
    setId(id)
    onChange(id === '' ? null : { type: 'asset', assetId: id })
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
