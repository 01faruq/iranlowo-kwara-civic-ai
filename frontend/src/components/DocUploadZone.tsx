import { UploadCloud, X } from 'lucide-react'
import { useRef, useState } from 'react'

interface DocUploadZoneProps {
  files: File[]
  onAdd: (incoming: FileList | File[]) => void
  onRemove: (index: number) => void
}

/** Drag-and-drop / camera zone. Files stay in RAM; nothing is persisted. */
export function DocUploadZone({ files, onAdd, onRemove }: DocUploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  return (
    <>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setIsDragging(false)
          if (e.dataTransfer.files.length > 0) onAdd(e.dataTransfer.files)
        }}
        className={`mt-3 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed p-6 text-center transition-colors ${
          isDragging ? 'border-brand bg-brand/10' : 'border-line bg-canvas'
        }`}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand/15 text-brand">
          <UploadCloud className="h-7 w-7" aria-hidden="true" />
        </span>
        <p className="mt-2 text-base font-bold text-ink">Drag and drop up to 3 document photos here</p>
        <p className="mt-1 text-sm font-medium text-ink-soft">
          PNG or JPG (max 5 MB each) • Checked in RAM only
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          aria-label="Select 1 to 3 document images"
          onChange={(e) => {
            if (e.target.files) onAdd(e.target.files)
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          aria-label="Choose document images from device"
          className="mt-4 min-h-[56px] rounded-full border border-brand/60 bg-brand/10 px-6 text-base font-bold text-brand hover:bg-brand/20"
        >
          Choose Photos ({files.length}/3)
        </button>
      </div>

      {files.length > 0 && (
        <ul className="mt-3 space-y-2" aria-label="Selected document files">
          {files.map((file, idx) => (
            <li
              key={`${file.name}-${idx}`}
              className="flex items-center justify-between gap-3 rounded-full border border-line bg-canvas py-1.5 pl-4 pr-1.5"
            >
              <span className="truncate text-sm font-semibold text-ink">
                {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)
              </span>
              <button
                type="button"
                onClick={() => onRemove(idx)}
                aria-label={`Remove ${file.name}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand text-ink hover:bg-line"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
