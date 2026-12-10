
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
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState('')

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
    setPreviewUrl(URL.createObjectURL(file))
  }

  function clearImage() {
    setPreviewUrl(null)
    setError('')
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
            <button type="button" disabled>
              Recognize Text
            </button>
          </div>

          <p className="development-note">
            Recognition preview: extracted text and suggested
            dates will appear here for your review.
            Nothing will be saved automatically.
          </p>
          <div className="scan-preview">
            <div>
              <h3>Example recognition result</h3>
              <p>UI prototype only — no image has been analyzed.</p>

              <p>
                <strong>Recognized text:</strong>
                {' '}BEST BY 12/18/2026
              </p>

              <p>
                <strong>Suggested date:</strong>
                {' '}December 18, 2026
              </p>

              <p>
                Please verify the suggested date before
                adding it to your inventory.
              </p>
            </div>
          </div>
          <details>
            <summary>Preview other recognition states</summary>

            <div className="scan-preview">
              <div>
                <h3>Loading</h3>
                <p>Recognizing text from your image...</p>

                <h3>Unreadable image</h3>
                <p>
                  No readable date was found.
                  Try taking a clearer photo or enter the date manually.
                </p>

                <h3>Recognition error</h3>
                <p>
                  Text recognition failed.
                  You can retry or enter the information manually.
                </p>

                <button type="button" disabled>
                  Retry recognition
                </button>

                <p>Design examples only — no recognition has been performed.</p>
              </div>
            </div>
          </details>
          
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
