
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'

type Props = {
  onCancel: () => void
  onManualEntry: () => void
}

export default function ScanDateScreen({
  onCancel,
  onManualEntry,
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
  const normalizedDateText = ocrText.replace(/\b0CT\b/gi, 'OCT')
  const dateCandidate =
    normalizedDateText.match(
      /\b(?:0?[1-9]|[12]\d|3[01])\s+(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\s+\d{2,4}\b/i
    )?.[0] ??
    normalizedDateText.match(
      /\b(?:0?[1-9]|[12]\d|3[01])[\s/-]+(?:0?[1-9]|1[0-2])[\s/-]+\d{2,4}\b/
    )?.[0] ??
    null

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
    selectedImageRef.current = file
    setPreviewUrl(URL.createObjectURL(file))
  }

  function clearImage() {
  selectedImageRef.current = null
  setPreviewUrl(null)
  setError('')
  setOcrStatus('idle')
  setOcrText('')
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
