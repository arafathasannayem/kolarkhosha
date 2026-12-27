import { useState } from "react";
import ImageUploadField from "./ImageUploadField.jsx";
import { getCategoryMeta } from "../utils/format.js";

const CATEGORY_SUGGESTIONS = [
  "CPU",
  "GPU",
  "Motherboard",
  "RAM",
  "Storage",
  "Power Supply",
  "Case",
  "Cooling",
  "Peripherals",
  "Monitor",
];

export default function ProductForm({ initial, onSubmit, onCancel, saving, serverError }) {
  const [form, setForm] = useState({
    name: initial?.name || "",
    category: initial?.category || "",
    price: initial ? String(initial.price) : "",
    stock: initial ? String(initial.stock) : "0",
    image_url: initial?.image_url || "",
    description: initial?.description || "",
  });
  const [error, setError] = useState("");
  const [uploadError, setUploadError] = useState("");

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const name = form.name.trim();
    const category = form.category.trim();
    const priceNumber = Number(form.price);
    const stockNumber = Number(form.stock);

    if (name.length < 2) return setError("Product name must be at least 2 characters.");
    if (category.length < 2) return setError("Category must be at least 2 characters.");
    if (form.price.trim() === "" || Number.isNaN(priceNumber) || priceNumber < 0) {
      return setError("Enter a valid price of 0 or more.");
    }
    if (!Number.isInteger(stockNumber) || stockNumber < 0) {
      return setError("Stock must be a whole number of 0 or more.");
    }
    const imageUrl = form.image_url.trim();
    if (imageUrl && !/^(https?:\/\/|\/)/.test(imageUrl)) {
      return setError("Image URL must start with http://, https:// or /.");
    }

    setError("");
    await onSubmit({
      name,
      category,
      price: priceNumber.toFixed(2),
      stock: stockNumber,
      image_url: imageUrl || null,
      description: form.description.trim(),
    });
  }

  const meta = getCategoryMeta(form.category || "PC Parts");
  const previewUrl = /^(https?:\/\/|\/)/.test(form.image_url.trim())
    ? form.image_url.trim()
    : null;

  return (
    <form className="panel product-form" onSubmit={handleSubmit} noValidate>
      <div className="panel-head">
        <h2>{initial ? "Edit product" : "Add a new product"}</h2>
        <button type="button" className="text-btn" onClick={onCancel}>
          Cancel
        </button>
      </div>

      <div className="form-grid">
        <div className="field field-wide">
          <label htmlFor="product-name">Product name</label>
          <input
            id="product-name"
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
            maxLength={200}
            placeholder="e.g. AMD Ryzen 7 7800X3D"
            required
          />
        </div>

        <div className="field">
          <label htmlFor="product-category">Category</label>
          <input
            id="product-category"
            list="category-suggestions"
            value={form.category}
            onChange={(event) => update("category", event.target.value)}
            maxLength={80}
            placeholder="e.g. CPU"
            required
          />
          <datalist id="category-suggestions">
            {CATEGORY_SUGGESTIONS.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </div>

        <div className="field">
          <label htmlFor="product-price">Price (USD)</label>
          <input
            id="product-price"
            type="number"
            min="0"
            step="0.01"
            value={form.price}
            onChange={(event) => update("price", event.target.value)}
            placeholder="0.00"
            required
          />
        </div>

        <div className="field">
          <label htmlFor="product-stock">Stock quantity</label>
          <input
            id="product-stock"
            type="number"
            min="0"
            step="1"
            value={form.stock}
            onChange={(event) => update("stock", event.target.value)}
            required
          />
        </div>

        <div className="field field-wide">
          <label>Product photo</label>
          <div className="product-photo-panel">
            <ImageUploadField
              endpoint="/uploads/product"
              value={previewUrl}
              onChange={(url) => {
                update("image_url", url || "");
                setUploadError("");
              }}
              label="Listing photo"
              hint="Upload a product photo (JPEG, PNG, WebP or GIF up to 5 MB). If you leave it empty, a category illustration is used automatically."
              fallback={<span className="upload-fallback">{meta.short}</span>}
              onError={setUploadError}
            />
            <div className="field image-url-field">
              <label htmlFor="product-image">Or paste an image URL</label>
              <input
                id="product-image"
                value={form.image_url}
                onChange={(event) => {
                  update("image_url", event.target.value);
                  setUploadError("");
                }}
                maxLength={500}
                placeholder="https://... or /api/..."
              />
            </div>
          </div>
          {uploadError && <span className="sr-only">{uploadError}</span>}
        </div>

        <div className="field field-wide">
          <label htmlFor="product-description">Description</label>
          <textarea
            id="product-description"
            rows={3}
            maxLength={5000}
            value={form.description}
            onChange={(event) => update("description", event.target.value)}
            placeholder="Key specs, condition and warranty details"
          />
        </div>
      </div>

      {(error || serverError) && (
        <p className="form-error" role="alert">
          {error || serverError}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving..." : initial ? "Save changes" : "Publish product"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}
