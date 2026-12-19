import { CheckCircle2, XCircle } from 'lucide-react'
import type { DocumentVerifyResponse } from '../types/api'

type FileResult = DocumentVerifyResponse['files'][number]

/** One uploaded document: quality gate verdict + extracted fields. */
export function DocFileCard({ file }: { file: FileResult }) {
  return (
    <div className="rounded-2xl border border-line bg-canvas p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="break-all text-base font-extrabold text-ink">{file.filename}</span>
        {file.quality_check.passed ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D1FAE5] px-3 py-1 text-sm font-extrabold text-[#065F46]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            PASS (Sharp &amp; Clear)
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEE2E2] px-3 py-1 text-sm font-extrabold text-[#991B1B]">
            <XCircle className="h-4 w-4" aria-hidden="true" />
            FAIL ({file.quality_check.issue ?? 'RETAKE'})
          </span>
        )}
      </div>
      <div className="mt-2 space-y-1 text-sm font-semibold text-ink-soft">
        <p>
          Sharpness (Laplacian):{' '}
          <strong className="text-ink">{file.quality_check.laplacian_variance.toFixed(1)}</strong>
        </p>
        <p>
          Brightness: <strong className="text-ink">{file.quality_check.mean_brightness.toFixed(1)} / 255</strong>
        </p>
        {file.doc_type && (
          <p>
            Detected Type: <strong className="text-ink">{file.doc_type}</strong>
          </p>
        )}
        {file.holder_name && (
          <p>
            Holder Name: <strong className="text-ink">{file.holder_name}</strong>
          </p>
        )}
      </div>
      {file.quality_check.detail && (
        <p className="mt-2 text-sm font-bold text-[#B91C1C]">{file.quality_check.detail}</p>
      )}
    </div>
  )
}
