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
