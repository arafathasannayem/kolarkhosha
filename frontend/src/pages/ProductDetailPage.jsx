import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiGet } from "../api/client.js";
import ProductImage from "../components/ProductImage.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { formatPrice, getCategoryMeta } from "../utils/format.js";

export default function ProductDetailPage() {
  const { id } = useParams();
  const { addItem } = useCart();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setNotFound(false);
    setAdded(false);
    setQuantity(1);
    apiGet(`/products/${id}`, { signal: controller.signal })
      .then((data) => setProduct(data))
      .catch((err) => {
        if (err.name === "AbortError") return;
        if (err.status === 404) setNotFound(true);
        else setError(err.message || "Unable to load product.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, retryKey]);

  if (loading) {
    return (
      <div className="page-shell">
        <div className="container">
          <LoadingState label="Loading product..." />
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="page-shell">
        <div className="container">
          <EmptyState
            title="Product not found"
            message="This listing may have been removed or is no longer available."
            actionLabel="Back to shop"
            actionTo="/"
          />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="page-shell">
        <div className="container">
          <ErrorState
            title="Couldn't load product"
            message={error}
            onRetry={() => setRetryKey((key) => key + 1)}
          />
        </div>
      </div>
    );
  }

  const meta = getCategoryMeta(product.category);
  const outOfStock = product.stock <= 0;
  const maxQty = Math.max(1, Math.min(product.stock, 99));

  function handleAdd() {
    const ok = addItem(product, quantity);
    if (ok) {
      setAdded(true);
      window.setTimeout(() => setAdded(false), 1600);
    }
  }

  return (
    <div className="page-shell">
      <div className="container">
        <Link to="/" className="back-link">
          ← Back to shop
        </Link>

        <div className="product-detail">
          <div className="detail-media" style={{ background: meta.gradient }}>
            <ProductImage
              src={product.image_url}
              alt={product.name}
              loading="eager"
              fallback={
                <>
                  <span className="detail-monogram">{meta.short}</span>
                  <span className="detail-media-category">{product.category}</span>
                </>
              }
            />
          </div>

          <div className="detail-info">
            <span className="product-category">{product.category}</span>
            <h1>{product.name}</h1>
            <div className="detail-meta">
              <span className="rating-badge rating-badge-inline">
                {product.rating > 0 ? `★ ${product.rating.toFixed(1)}` : "New listing"}
              </span>
              <span className="detail-seller">Sold by {product.seller_name}</span>
            </div>
            <div className="detail-report-row">
              {user?.role === "customer" ? (
                <Link to={`/report?seller_id=${product.seller_id}`} className="text-btn">
                  Report seller
                </Link>
              ) : !user ? (
                <Link
                  to="/login"
                  state={{ from: { pathname: "/report", search: `?seller_id=${product.seller_id}` } }}
                  className="text-btn"
                >
                  Log in to report seller
                </Link>
              ) : null}
            </div>

            <div className="detail-price-row">
              <span className="detail-price">{formatPrice(product.price)}</span>
              <span className={`stock-note${outOfStock ? " out" : product.stock <= 5 ? " low" : ""}`}>
                {outOfStock
                  ? "Out of stock"
                  : product.stock <= 5
                    ? `Only ${product.stock} left`
                    : `${product.stock} in stock`}
              </span>
            </div>

            <p className="detail-description">
              {product.description || "No description provided for this product."}
            </p>

            <div className="detail-actions">
              <div className="qty-control qty-control-lg" aria-label="Quantity">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                  disabled={quantity <= 1 || outOfStock}
                >
                  −
                </button>
                <input
                  type="number"
                  min="1"
                  max={maxQty}
                  value={quantity}
                  aria-label="Quantity"
                  onChange={(event) => {
                    const next = parseInt(event.target.value, 10);
                    if (!Number.isNaN(next)) setQuantity(Math.min(Math.max(next, 1), maxQty));
                  }}
                  disabled={outOfStock}
                />
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((value) => Math.min(maxQty, value + 1))}
                  disabled={quantity >= maxQty || outOfStock}
                >
                  +
                </button>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={handleAdd}
                disabled={outOfStock}
              >
                {outOfStock ? "Out of stock" : added ? "Added to cart ✓" : "Add to cart"}
              </button>
              <Link to="/cart" className="btn btn-outline">
                View cart
              </Link>
            </div>
            <p className="detail-note">Your cart is stored in this browser only.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
