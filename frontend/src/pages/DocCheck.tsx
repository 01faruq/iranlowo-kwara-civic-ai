import { Lock, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { verifyDocuments } from '../api/client'
import { DocResult } from '../components/DocResult'
import { DocUploadZone } from '../components/DocUploadZone'
import {
  ErrorNote,
  LoadingNote,
  PageIntro,
  Surface,
  inputClass,
  labelClass,
} from '../design/blocks'
import { Button } from '../design/ui'
import { SHELL_COPY } from '../i18n/copy'
import type { DocumentVerifyResponse, LanguageCode } from '../types/api'
import { createSyntheticMismatchDemoFiles } from '../utils/syntheticDocs'

const TARGET_PROGRAMS = [
  { id: 'kwara_ng_cares_2', label: 'Kwara NG-CARES 2.0 Nano / MSME Grant (kwara_ng_cares_2)' },
  { id: 'kwara_bursary_2026', label: 'Kwara State Bursary Award (kwara_bursary_2026)' },
]

export function DocCheck({ language }: { language: LanguageCode }) {
  const [programId, setProgramId] = useState('kwara_ng_cares_2')
  const [files, setFiles] = useState<File[]>([])
  const [result, setResult] = useState<DocumentVerifyResponse | null>(null)
  const [loadingStage, setLoadingStage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const copy = SHELL_COPY[language].doc

  const addFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming).filter((file) => file.type.startsWith('image/'))
    if (arr.length === 0) {
      setError('Please upload image files (PNG, JPG, WebP) only.')
      return
    }
    setError(null)
    setFiles((prev) => [...prev, ...arr].slice(0, 3))
  }

  const runVerification = async (targetProgramId: string, targetFiles: File[]) => {
    if (targetFiles.length === 0) {
      setError('Upload 1 to 3 document photos or click "Load Synthetic Mismatch Demo".')
      return
    }
    setError(null)
    setLoadingStage('Running in-memory OpenCV sharpness check & cross-document name audit...')
    try {
      setResult(await verifyDocuments({ programId: targetProgramId, language, files: targetFiles }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document verification failed.')
    } finally {
      setLoadingStage(null)
    }
  }

  const runSyntheticDemo = async () => {
    setError(null)
    setLoadingStage('Generating synthetic Admission Letter & mismatched Student ID in memory...')
    try {
      const demoFiles = await createSyntheticMismatchDemoFiles()
      setProgramId('kwara_bursary_2026')
      setFiles(demoFiles)
      await runVerification('kwara_bursary_2026', demoFiles)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run synthetic mismatch demo.')
      setLoadingStage(null)
    }
  }

  return (
    <section aria-label="Pre-Submission Document Checker" className="space-y-5">
      <PageIntro title={copy.title} subtitle={copy.subtitle} />

      <div
        className="flex items-center gap-3 rounded-3xl border border-[#065F46]/50 bg-[#D1FAE5] p-3.5 text-sm font-bold text-[#065F46]"
        role="note"
        aria-label="Privacy guarantee"
      >
        <Lock className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>
          Privacy First: Checked in memory, never stored. Your photos are discarded immediately after
          verification.
        </span>
      </div>

      <Surface>
        <label htmlFor="doc-program-select" className={labelClass}>
          Step 1: Choose Target Kwara Scheme
        </label>
        <select
          id="doc-program-select"
          value={programId}
          onChange={(e) => setProgramId(e.target.value)}
          aria-label="Choose Target Kwara Scheme"
          className={`mt-2 ${inputClass}`}
        >
          {TARGET_PROGRAMS.map((prog) => (
            <option key={prog.id} value={prog.id}>
              {prog.label}
            </option>
          ))}
        </select>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <span className={labelClass}>Step 2: Upload 1–3 Document Images</span>
          <button
            type="button"
            onClick={() => void runSyntheticDemo()}
            disabled={Boolean(loadingStage)}
            aria-label="Load Synthetic Mismatch Demo with Admission Letter and Student ID"
            className="inline-flex min-h-[56px] items-center gap-2 rounded-full border-2 border-[#92400E] bg-[#FEF3C7] px-4 text-sm font-extrabold text-[#92400E] disabled:opacity-60"
          >
            <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Load Synthetic Mismatch Demo</span>
          </button>
        </div>

        <DocUploadZone
          files={files}
          onAdd={addFiles}
          onRemove={(index) => setFiles((prev) => prev.filter((_, idx) => idx !== index))}
        />

        <Button
          type="button"
          onClick={() => void runVerification(programId, files)}
          disabled={Boolean(loadingStage) || files.length === 0}
          aria-label="Verify selected documents now"
          className="mt-5 w-full text-lg"
        >
          Verify Documents Now
        </Button>
      </Surface>

      {loadingStage && <LoadingNote stage={loadingStage} />}
      {error && <ErrorNote message={error} />}
      {result && <DocResult result={result} />}
    </section>
  )
}
