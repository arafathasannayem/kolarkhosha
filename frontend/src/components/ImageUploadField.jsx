import { useRef, useState } from "react";
import { apiUpload } from "../api/client.js";
import ProductImage from "./ProductImage.jsx";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 5 * 1024 * 1024;

export function validateImageFile(file) {
  if (!file) return "Choose an image file first.";
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return "Use a JPEG, PNG, WebP or GIF image.";
  }
  if (file.size > MAX_BYTES) {
    return "Image is too large. Maximum size is 5 MB.";
  }
  return "";
}

export default function ImageUploadField({
  endpoint,
  value,
  onChange,
  label = "Photo",
  hint = "JPEG, PNG, WebP or GIF up to 5 MB.",
  fallback,
  removable = true,
  onError,
}) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState("");

  function reportError(message) {
    setLocalError(message);
    if (onError) onError(message);
  }

  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const validationError = validateImageFile(file);
    if (validationError) {
      reportError(validationError);
      return;
    }
    setLocalError("");
    setUploading(true);
    try {
      const result = await apiUpload(endpoint, file);
      onChange(result.url);
    } catch (err) {
      reportError(err.message || "Unable to upload image.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="upload-field">
      <div className="upload-preview" aria-hidden="true">
        <ProductImage src={value} alt="" fallback={fallback} />
      </div>
      <div className="upload-controls">
        <span className="upload-label">{label}</span>
        <div className="upload-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? "Uploading..." : value ? "Replace photo" : "Upload photo"}
          </button>
          {removable && value && !uploading && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setLocalError("");
                onChange(null);
              }}
            >
              Remove
            </button>
          )}
        </div>
        <span className="upload-hint">{hint}</span>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          aria-label={label}
          onChange={handleFile}
          tabIndex={-1}
        />
        {localError && (
          <span className="form-error upload-error" role="alert">
            {localError}
          </span>
        )}
      </div>
    </div>
  );
}
