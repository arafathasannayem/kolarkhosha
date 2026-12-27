import { useEffect, useState } from "react";

export default function FilterPanel({ categories, values, onUpdate, onReset, open, onClose }) {
  const [minPrice, setMinPrice] = useState(values.min_price || "");
  const [maxPrice, setMaxPrice] = useState(values.max_price || "");
  const [priceError, setPriceError] = useState("");

  useEffect(() => {
    setMinPrice(values.min_price || "");
    setMaxPrice(values.max_price || "");
    setPriceError("");
  }, [values.min_price, values.max_price]);

  function applyPrice(event) {
    event.preventDefault();
    const min = minPrice.trim();
    const max = maxPrice.trim();

    if (min !== "" && Number.isNaN(Number(min))) return setPriceError("Enter a valid minimum price.");
    if (max !== "" && Number.isNaN(Number(max))) return setPriceError("Enter a valid maximum price.");
    if (min !== "" && Number(min) < 0) return setPriceError("Minimum price cannot be negative.");
    if (max !== "" && Number(max) < 0) return setPriceError("Maximum price cannot be negative.");
    if (min !== "" && max !== "" && Number(min) > Number(max)) {
      return setPriceError("Minimum price cannot be greater than maximum price.");
    }

    setPriceError("");
    onUpdate({ min_price: min || null, max_price: max || null });
  }

  return (
    <>
      <div className={`filter-backdrop${open ? " open" : ""}`} onClick={onClose} aria-hidden="true" />
      <aside className={`filter-panel${open ? " open" : ""}`} aria-label="Product filters">
        <div className="filter-head">
          <h2>Filters</h2>
          <button type="button" className="filter-close" onClick={onClose} aria-label="Close filters">
            ✕
          </button>
        </div>

        <div className="filter-group">
          <label htmlFor="filter-category">Category</label>
          <select
            id="filter-category"
            value={values.category || ""}
            onChange={(event) => onUpdate({ category: event.target.value || null })}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.name} value={category.name}>
                {category.name} ({category.count})
              </option>
            ))}
          </select>
        </div>

        <form className="filter-group" onSubmit={applyPrice}>
          <span className="filter-label">Price range (USD)</span>
          <div className="price-row">
            <input
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              placeholder="Min"
              aria-label="Minimum price"
              value={minPrice}
              onChange={(event) => setMinPrice(event.target.value)}
            />
            <span>–</span>
            <input
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              placeholder="Max"
              aria-label="Maximum price"
              value={maxPrice}
              onChange={(event) => setMaxPrice(event.target.value)}
            />
          </div>
          {priceError && <p className="field-error">{priceError}</p>}
          <button type="submit" className="btn btn-secondary btn-sm btn-block">
            Apply price
          </button>
        </form>

        <div className="filter-group">
          <label htmlFor="filter-rating">Minimum rating</label>
          <select
            id="filter-rating"
            value={values.min_rating || ""}
            onChange={(event) => onUpdate({ min_rating: event.target.value || null })}
          >
            <option value="">Any rating</option>
            <option value="3">3.0 & up</option>
            <option value="4">4.0 & up</option>
            <option value="4.5">4.5 & up</option>
          </select>
        </div>

        <div className="filter-group">
          <label htmlFor="filter-sort">Sort by</label>
          <select
            id="filter-sort"
            value={values.sort || "newest"}
            onChange={(event) =>
              onUpdate({ sort: event.target.value === "newest" ? null : event.target.value })
            }
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating_desc">Top Rated</option>
            <option value="name_asc">Name A–Z</option>
          </select>
        </div>

        <button type="button" className="btn btn-ghost btn-sm btn-block" onClick={onReset}>
          Reset all filters
        </button>
      </aside>
    </>
  );
}
