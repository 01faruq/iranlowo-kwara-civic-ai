/**
 * Generate crisp, high-contrast synthetic document PNGs in memory using HTML Canvas.
 * These pass the real backend OpenCV sharpness & brightness gate while containing
 * 100% synthetic citizen data (Ibrahim Adewale Musa vs. Musa Ibrahim Balogun).
 */
async function renderSyntheticDocPng(
  filename: string,
  title: string,
  lines: string[],
): Promise<File> {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 600
  const ctx = canvas.getContext('2d')

  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable in this browser.')
  }

  // Bright daylight paper background (mean brightness ~220)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Crisp double border for high edge contrast (passes OpenCV Laplacian variance)
  ctx.strokeStyle = '#0F172A'
  ctx.lineWidth = 6
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48)
  ctx.strokeStyle = '#047857'
  ctx.lineWidth = 3
  ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72)

  // Header band
  ctx.fillStyle = '#047857'
  ctx.fillRect(36, 36, canvas.width - 72, 92)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 30px sans-serif'
  ctx.fillText(title, 64, 94)

  // Document text body
  ctx.fillStyle = '#0F172A'
  ctx.font = 'bold 26px sans-serif'
  let y = 190
  for (const line of lines) {
    ctx.fillText(line, 64, y)
    y += 52
  }

  // Synthetic stamp
  ctx.strokeStyle = '#991B1B'
  ctx.lineWidth = 3
  ctx.strokeRect(64, 465, 420, 64)
  ctx.fillStyle = '#991B1B'
  ctx.font = 'bold 20px sans-serif'
  ctx.fillText('100% SYNTHETIC DEMO DOCUMENT', 82, 505)

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result)
      else reject(new Error(`Failed to render ${filename}`))
    }, 'image/png')
  })

  return new File([blob], filename, { type: 'image/png' })
}

export async function createSyntheticMismatchDemoFiles(): Promise<File[]> {
  const admissionLetter = await renderSyntheticDocPng(
    'synthetic_admission_letter.png',
    'FEDERAL UNIVERSITY ILORIN — ADMISSION LETTER',
    [
      'Document Type: Admission Letter (300 Level)',
      'Student Name: Ibrahim Adewale Musa',
      'State of Origin: Kwara State (Ilorin South LGA)',
      'Academic Session: 2025/2026',
      'Ref: SYNTH-UNILORIN-002',
    ],
  )

  const studentId = await renderSyntheticDocPng(
    'synthetic_student_id.png',
    'STUDENT IDENTITY CARD — SYNTHETIC SAMPLE',
    [
      'Document Type: Student ID Card',
      'Holder Name: Musa Ibrahim Balogun',
      'Faculty: Physical Sciences (300L)',
      'Matric No: 22/00SYNTH002',
      'Valid Until: Dec 2026',
    ],
  )

  return [admissionLetter, studentId]
}

/**
 * Generate a deliberately blurry (soft gradient + blur) synthetic stall photo in memory
 * so the backend OpenCV Laplacian-variance gate rejects it with TOO_BLURRY (< 60)
 * while keeping mean brightness comfortable (~135, so it triggers blur, not darkness).
 */
export async function createSyntheticBlurryStallPhoto(): Promise<File> {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 600
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable in this browser.')
  }

  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
  grad.addColorStop(0, '#9CA3AF')
  grad.addColorStop(0.5, '#6B7280')
  grad.addColorStop(1, '#4B5563')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Soft low-frequency shadow band (no sharp edges -> low Laplacian variance)
  ctx.save()
  ctx.filter = 'blur(26px)'
  ctx.fillStyle = '#B4B9C2'
  ctx.fillRect(100, 120, 700, 340)
  ctx.fillStyle = '#5B6472'
  ctx.font = 'bold 48px sans-serif'
  ctx.fillText('OJA OBA MARKET STALL', 150, 290)
  ctx.restore()

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result)
      else reject(new Error('Failed to render blurry synthetic stall photo'))
    }, 'image/png')
  })

  return new File([blob], 'synthetic_shop_photo_blurry.png', { type: 'image/png' })
}

/**
 * Generate a crisp, daylight-bright synthetic Oja Oba stall photo in memory
 * that reliably passes OpenCV sharpness & glare checks and maps to doc_type="shop_photo".
 */
export async function createSyntheticClearStallPhoto(): Promise<File> {
  return renderSyntheticDocPng(
    'synthetic_shop_photo_clear.png',
    'OJA OBA MARKET — PHYSICAL STALL PHOTO',
    [
      'Document Type: Physical Shop / Market Stall',
      'Location: Oja Oba Market, Ilorin West LGA',
      'Trade: Foodstuff & Pepper Stall (4 Years)',
      'Lighting: Clear Daylight · All 4 Edges Visible',
      'Privacy: Verified In-Memory Only (0 Bytes Saved)',
    ],
  )
}
