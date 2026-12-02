import * as React from 'react'
import S10Generated from '../generated/S10AssetDetail'
import { startAssetDetailRead, type AssetDetailRead } from './asset-detail-read'
import { useAssetSection } from './asset-related-read'

export default function S10Live({ assetId, onBack, onSessionExpired }: {
  assetId: string; onBack: () => void; onSessionExpired?: () => void
}): React.ReactElement {
  const [read, setRead] = React.useState<AssetDetailRead>({ status: 'loading', asset: null })
  const [attempt, retry] = React.useReducer((n: number) => n + 1, 0)
  React.useEffect(() => {
    if (document.querySelector('[aria-modal="true"]')) return
    document.querySelector<HTMLButtonElement>('[data-ui-s10] [data-ui-head] button')?.focus()
  }, [assetId])
  React.useEffect(() => startAssetDetailRead(assetId, setRead, onSessionExpired), [assetId, attempt, onSessionExpired])
  const a = read.asset
  const movements = useAssetSection('movements', assetId, read.status === 'ready', onSessionExpired)
  const service = useAssetSection('history', assetId, read.status === 'ready', onSessionExpired)
  const coverage = useAssetSection('coverage', assetId, read.status === 'ready', onSessionExpired)
  const holder = useAssetSection('source', assetId, read.status === 'ready', onSessionExpired)
  const cover = a ? [a.applecare_until && `AppleCare: ${a.applecare_until}`, a.insurance_until && `Insurance: ${a.insurance_until}`].filter(Boolean).join(' · ') : ''
  const reference = a ? [a.invoice_number && `Invoice: ${a.invoice_number}`, a.po_reference && `PO: ${a.po_reference}`].filter(Boolean).join(' · ') : ''
  return React.createElement(S10Generated, {
    status: read.status, onBack, onRetry: retry, movements, service, coverage, holder,
    assetTag: a?.asset_tag ?? '', serial: a?.serial_number ?? '', model: a?.model ?? '',
    classLabel: a?.asset_class_alias ?? '', classCode: a ? String(a.asset_class_code).padStart(4, '0') : '',
    custodyLabel: a?.state_alias ?? (a?.config_source_code === 20 ? 'Workbook record; custody unverified' : ''), custodyCode: a?.state_code == null ? '' : String(a.state_code).padStart(4, '0'),
    processor: a?.cpu ?? '', memory: a?.ram ?? '', storage: a?.disk ?? '', operatingSystem: a?.os ?? '',
    configCapturedText: a?.config_captured_at ?? (a?.config_source_code === 20 ? 'Observation date not recorded in workbook' : ''), purchaseDateText: a?.purchase_date ?? '',
    warrantyDateText: a?.warranty_until ?? '', coverageDateText: cover,
    sellerText: a?.vendor_or_seller ?? '', referenceText: reference,
  })
}
