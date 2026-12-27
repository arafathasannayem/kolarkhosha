import { useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { formatPrice, getCategoryMeta } from "../utils/format.js";
import ProductImage from "./ProductImage.jsx";

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);
  const meta = getCategoryMeta(product.category);
  const outOfStock = product.stock <= 0;
  const lowStock = !outOfStock && product.stock <= 5;

  function handleAdd() {
    if (outOfStock) return;
    const ok = addItem(product, 1);
    if (ok) {
      setAdded(true);
      window.setTimeout(() => setAdded(false), 1400);
    }
  }

  return (
    <article className="product-card">
      <Link to={`/products/${product.id}`} className="product-media" style={{ background: meta.gradient }}>
        <ProductImage
          src={product.image_url}
          alt={product.name}
          fallback={
            <>
              <span className="product-monogram">{meta.short}</span>
              <span className="product-media-category">{product.category}</span>
            </>
          }
        />
        <span className="rating-badge" title="Average rating">
          {product.rating > 0 ? `★ ${product.rating.toFixed(1)}` : "New"}
        </span>
      </Link>

      <div className="product-body">
        <span className="product-category">{product.category}</span>
        <Link to={`/products/${product.id}`} className="product-name-link">
          <h3 className="product-name">{product.name}</h3>
        </Link>
        <p className="product-seller">by {product.seller_name}</p>

        <div className="product-footer">
          <div className="product-price-wrap">
            <span className="product-price">{formatPrice(product.price)}</span>
            <span className={`stock-note${outOfStock ? " out" : lowStock ? " low" : ""}`}>
              {outOfStock ? "Out of stock" : lowStock ? `Only ${product.stock} left` : "In stock"}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm btn-add"
            onClick={handleAdd}
            disabled={outOfStock}
          >
            {outOfStock ? "Sold out" : added ? "Added ✓" : "Add to cart"}
          </button>
        </div>
      </div>
    </article>
  );
}
