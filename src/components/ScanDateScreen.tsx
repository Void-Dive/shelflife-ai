import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'

type DateSuggestion = {
  iso: string
  label: string
}

const monthNames = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
]

function findPrintedDate(text: string): string | null {
  const normalized = text.replace(/\b0CT\b/gi, 'OCT')
  return (
    normalized.match(
      /\b(?:0?[1-9]|[12]\d|3[01])\s+(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\s+\d{2,4}\b/i
    )?.[0] ??
    normalized.match(
      /\b(?:0?[1-9]|[12]\d|3[01])[\s/-]+(?:0?[1-9]|[12]\d|3[01])[\s/-]+\d{2,4}\b/
    )?.[0] ??
    null
  )
}

function expandYear(value: string): number {
  const year = Number(value)
  // A two-digit printed year is tentative until the user checks the label.
  return value.length === 2 ? (year >= 70 ? 1900 + year : 2000 + year) : year
}

function validDateIso(year: number, month: number, day: number): string | null {
  if (year < 1900 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return null
  const parsed = new Date(Date.UTC(year, month - 1, day, 12))
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) return null
  return `${year.toString().padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function getDateSuggestions(candidate: string | null): DateSuggestion[] {
  if (!candidate) return []

  const named = candidate.match(/^(\d{1,2})\s+([A-Z]{3})\s+(\d{2,4})$/i)
  if (named) {
    const month = monthNames.indexOf(named[2].toUpperCase()) + 1
    const iso = validDateIso(expandYear(named[3]), month, Number(named[1]))
    return iso ? [{ iso, label: 'Suggested date' }] : []
  }

  const numeric = candidate.match(/^(\d{1,2})[\s/-]+(\d{1,2})[\s/-]+(\d{2,4})$/)
  if (!numeric) return []

  const first = Number(numeric[1])
  const second = Number(numeric[2])
  const year = expandYear(numeric[3])
  const options: DateSuggestion[] = []

  const monthFirst = validDateIso(year, first, second)
  const dayFirst = validDateIso(year, second, first)
  if (monthFirst) options.push({ iso: monthFirst, label: 'Month / day / year' })
  if (dayFirst && dayFirst !== monthFirst) options.push({ iso: dayFirst, label: 'Day / month / year' })

  return options
}

function readableDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  })
}

type Props = {
  onCancel: () => void
  onManualEntry: () => void
  onDateConfirmed?: (date: string) => void
}

export default function ScanDateScreen({
  onCancel,
  onManualEntry,
  onDateConfirmed,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const selectedImageRef = useRef<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [ocrStatus, setOcrStatus] = useState<
    'idle' | 'loading' | 'success' | 'unreadable' | 'error'
  >('idle')

  const [ocrText, setOcrText] = useState('')
  const [reviewDate, setReviewDate] = useState('')
  const [reviewError, setReviewError] = useState('')
  const dateCandidate = findPrintedDate(ocrText)
  const dateSuggestions = getDateSuggestions(dateCandidate)

  function handleConfirmDate() {
    if (!reviewDate) {
      setReviewError('Please select a date before continuing.')
      return
    }

    const parsedDate = new Date(`${reviewDate}T12:00:00Z`)

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(reviewDate) ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== reviewDate
    ) {
      setReviewError('Please enter a valid calendar date.')
      return
    }

    if (!onDateConfirmed) {
      setReviewError('Date confirmation is not connected yet.')
      return
    }

    setReviewError('')
    onDateConfirmed(reviewDate)
  }

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPG, PNG, or WebP image.')
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('The image must be 10 MB or smaller.')
      return
    }

    setError('')
    setOcrStatus('idle')
    setOcrText('')
    setReviewDate('')
    setReviewError('')
    selectedImageRef.current = file
    setPreviewUrl(URL.createObjectURL(file))
  }

  function clearImage() {
    selectedImageRef.current = null
    setPreviewUrl(null)
    setError('')
    setOcrStatus('idle')
    setOcrText('')
    setReviewDate('')
    setReviewError('')
  }

  async function optimizeImageForOCR(file: File): Promise<File> {
    const imageUrl = URL.createObjectURL(file)

    try {
      const image = new Image()
      image.src = imageUrl

      await image.decode()

      // Limit large photographs to 1600 pixels.
      const maxDimension = 1600

      const scale = Math.min(
        1,
        maxDimension / Math.max(image.naturalWidth, image.naturalHeight)
      )

      const width = Math.max(1, Math.round(image.naturalWidth * scale))
      const height = Math.max(1, Math.round(image.naturalHeight * scale))

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height

      const context = canvas.getContext('2d')

      if (!context) {
        throw new Error('Could not prepare image for recognition.')
      }

      context.drawImage(image, 0, 0, width, height)

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) {
              resolve(result)
            } else {
              reject(new Error('Image optimization failed.'))
            }
          },
          'image/jpeg',
          0.85
        )
      })

      // Release the temporary canvas memory.
      canvas.width = 0
      canvas.height = 0

      return new File([blob], 'optimized-label.jpg', {
        type: 'image/jpeg',
      })
    } finally {
      URL.revokeObjectURL(imageUrl)
    }
  }

  async function handlePaddleOCRTest() {
    const file = selectedImageRef.current

    if (!file || ocrStatus === 'loading') return

    setOcrStatus('loading')
    setOcrText('')
    setReviewDate('')
    setReviewError('')
    setReviewDate('')
    setReviewError('')

    try {
      const optimizedFile = await optimizeImageForOCR(file)
      const { PaddleOCR } = await import('@paddleocr/paddleocr-js')

      const ocr = await PaddleOCR.create({
        lang: 'en',
        ocrVersion: 'PP-OCRv6',

        textDetectionModelName: 'PP-OCRv6_small_det',
        textDetectionModelAsset: {
          url: '/ocr-models/PP-OCRv6_small_det_onnx_infer.tar',
        },

        textRecognitionModelName: 'PP-OCRv6_small_rec',
        textRecognitionModelAsset: {
          url: '/ocr-models/PP-OCRv6_small_rec_onnx_infer.tar',
        },

        ortOptions: {
          backend: 'wasm',
        },
      })

      try {
        const [result] = await ocr.predict(optimizedFile)

        if (selectedImageRef.current !== file) return

        const text = (result?.items ?? [])
          .map(item => item.text)
          .join('\n')
          .trim()

        console.log('PaddleOCR results:', result?.items)

        setOcrText(text)
        const suggestions = getDateSuggestions(findPrintedDate(text))
        // Prefill only when one calendar interpretation is possible.
        // All suggestions still require an explicit confirmation.
        setReviewDate(suggestions.length === 1 ? suggestions[0].iso : '')
        setOcrStatus(text ? 'success' : 'unreadable')
      } finally {
        await ocr.dispose()
      }
    } catch (error) {
      if (selectedImageRef.current !== file) return

      console.error('PaddleOCR failed:', error)
      setOcrStatus('error')
    }
  }

  return (
    <section className="scan-screen">
      <h2>Photograph a food label</h2>

      <p>
        Take a picture of the printed food date or
        choose an image from your device.
      </p>

      <div className="scan-preview">
        {previewUrl ? (
          <>
            <img
              src={previewUrl}
              alt="Selected food label preview"
              style={{
                maxWidth: '100%',
                maxHeight: '240px',
                objectFit: 'contain',
                borderRadius: '8px',
              }}
            />
            <p>Image selected</p>
          </>
        ) : (
          <>
            <span aria-hidden="true">📷</span>
            <p>No image selected</p>
          </>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleImageChange}
        style={{ display: 'none' }}
      />

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleImageChange}
        style={{ display: 'none' }}
      />

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      <div className="scan-actions">
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
        >
          Take photo
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
        >
          {previewUrl ? 'Replace image' : 'Choose image'}
        </button>
      </div>

      {previewUrl && (
        <button
          className="cancel-button"
          type="button"
          onClick={clearImage}
        >
          Clear selected image
        </button>
      )}

      {previewUrl && (
        <div className="scan-recognition-design">
          <div className="scan-actions">
            <button
              type="button"
              onClick={handlePaddleOCRTest}
              disabled={ocrStatus === 'loading'}
            >
              {ocrStatus === 'loading'
                ? 'Recognizing...'
                : 'Recognize Text'}
            </button>
          </div>

          <p className="development-note">
            Recognized text may contain mistakes.
            Always verify dates before entering them.
            Nothing is saved automatically.
          </p>

          {ocrStatus === 'loading' && (
            <div className="scan-preview" role="status">
              <p>Recognizing text from your image...</p>
            </div>
          )}

          {ocrStatus === 'success' && (
            <div className="scan-preview">
              <div>
                <h3>Recognized text</h3>
                <details style={{ textAlign: 'left' }}>
                  <summary>View full recognized text</summary>

                  <pre
                    style={{
                      whiteSpace: 'pre-wrap',
                      overflowWrap: 'anywhere',
                      textAlign: 'left',
                    }}
                  >
                    {ocrText}
                  </pre>
                </details>

                {dateCandidate ? (
                  <p>
                    <strong>Possible date (unverified):</strong>{' '}
                    {dateCandidate}
                  </p>
                ) : (
                  <p role="status">
                    No clear date detected.
                    Try taking a closer photo or enter the date manually.
                  </p>
                )}

                {dateSuggestions.length > 1 && (
                  <div style={{ textAlign: 'left', marginTop: '12px' }}>
                    <p role="status">
                      This printed date is ambiguous. Choose the correct
                      interpretation after checking the label:
                    </p>
                    {dateSuggestions.map((option) => (
                      <button
                        key={option.iso}
                        type="button"
                        className="secondary-button"
                        aria-pressed={reviewDate === option.iso}
                        onClick={() => {
                          setReviewDate(option.iso)
                          setReviewError('')
                        }}
                        style={{ display: 'block', width: '100%', marginBottom: '8px' }}
                      >
                        {readableDate(option.iso)} ({option.label})
                        {reviewDate === option.iso ? ' ✓' : ''}
                      </button>
                    ))}
                  </div>
                )}

                {dateCandidate && dateSuggestions.length === 0 && (
                  <p role="status">
                    That recognized date isn't a valid calendar date.
                    Please correct it using the date field below.
                  </p>
                )}

                <div style={{ marginTop: '16px', textAlign: 'left' }}>
                  <label
                    htmlFor="review-date"
                    style={{ display: 'block', marginBottom: '8px' }}
                  >
                    Review or correct date
                  </label>

                  <input
                    id="review-date"
                    type="date"
                    value={reviewDate}
                    onChange={(event) => {
                      setReviewDate(event.target.value)
                      setReviewError('')
                    }}
                    aria-invalid={Boolean(reviewError)}
                    style={{
                      width: '100%',
                      padding: '12px',
                      borderRadius: '8px',
                      boxSizing: 'border-box',
                    }}
                  />

                  {reviewError && (
                    <p className="field-error" role="alert">
                      {reviewError}
                    </p>
                  )}
                </div>
                <button
                  className="primary-button"
                  type="button"
                  onClick={handleConfirmDate}
                >
                  Confirm Date
                </button>

                <p>
                  Review the text carefully.
                  Enter the correct date manually if needed.
                </p>
              </div>
            </div>
          )}

          {ocrStatus === 'unreadable' && (
            <div className="scan-preview" role="status">
              <div>
                <h3>No readable text found</h3>
                <p>
                  Try taking a clearer photo or
                  enter the information manually.
                </p>
              </div>
            </div>
          )}

          {ocrStatus === 'error' && (
            <div className="scan-preview" role="alert">
              <div>
                <h3>Recognition failed</h3>
                <p>
                  Try Recognize Text again or
                  enter the information manually.
                </p>
              </div>
            </div>
          )}

        </div>
      )}

      <button
        className="cancel-button"
        type="button"
        onClick={onManualEntry}
      >
        Enter food manually
      </button>

      <button
        className="cancel-button"
        type="button"
        onClick={onCancel}
      >
        Back to inventory
      </button>
    </section>
  )
}
