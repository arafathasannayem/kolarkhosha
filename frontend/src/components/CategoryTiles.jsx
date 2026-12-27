import { getCategoryMeta } from "../utils/format.js";

export default function CategoryTiles({ categories, activeCategory, onSelect }) {
  if (!categories.length) return null;

  return (
    <section id="categories" className="section" aria-labelledby="categories-title">
      <div className="section-head">
        <h2 id="categories-title">
          <span className="section-icon">▦</span> Shop by Category
        </h2>
        {activeCategory && (
          <button type="button" className="text-btn" onClick={() => onSelect(null)}>
            Clear filter
          </button>
        )}
      </div>
      <div className="category-grid">
        {categories.map((category) => {
          const meta = getCategoryMeta(category.name);
          const active = activeCategory?.toLowerCase() === category.name.toLowerCase();
          return (
            <button
              key={category.name}
              type="button"
              className={`category-tile${active ? " active" : ""}`}
              onClick={() => onSelect(active ? null : category.name)}
            >
              <span className="category-tile-art" style={{ background: meta.gradient }}>
                {meta.short}
              </span>
              <span className="category-tile-name">{category.name}</span>
              <span className="category-tile-count">{category.count} items</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
