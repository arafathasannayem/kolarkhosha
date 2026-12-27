import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGet } from "../api/client.js";
import ProductImage from "../components/ProductImage.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews.jsx";
import { useCart } from "../context/CartContext.jsx";
import { formatPrice, getCategoryMeta } from "../utils/format.js";

export default function CartPage() {
  const { entries, setQuantity, removeItem, clearCart } = useCart();
  const [productsById, setProductsById] = useState({});
  const [missingIds, setMissingIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  const idsKey = entries.map((entry) => entry.productId).join(",");

  useEffect(() => {
    const ids = entries.map((entry) => entry.productId);
    if (ids.length === 0) {
      setProductsById({});
      setMissingIds([]);
      setLoading(false);
      setError("");
      return undefined;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError("");

    Promise.all(
      ids.map(async (id) => {
        try {
          const product = await apiGet(`/products/${id}`, { signal: controller.signal });
          return { id, product };
        } catch (err) {
          if (err.name === "AbortError") throw err;
          if (err.status === 404) return { id, product: null };
          throw err;
        }
      })
    )
      .then((results) => {
        if (!active) return;
        const map = {};
        const gone = [];
        results.forEach(({ id, product }) => {
          if (product) map[id] = product;
          else gone.push(id);
        });
        setProductsById(map);
        setMissingIds(gone);
      })
      .catch((err) => {
        if (active && err.name !== "AbortError") {
          setError(err.message || "Unable to load cart items.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, retryKey]);

  const foundEntries = entries
    .map((entry) => ({ entry, product: productsById[entry.productId] }))
    .filter(({ product }) => Boolean(product));

  const itemCount = foundEntries.reduce((sum, { entry }) => sum + entry.qty, 0);
  const total = foundEntries.reduce(
    (sum, { entry, product }) => sum + Number(product.price) * entry.qty,
    0
  );

  if (entries.length === 0) {
    return (
      <div className="page-shell">
        <div className="container">
          <div className="page-heading">
            <h1>Your cart</h1>
          </div>
          <EmptyState
            title="Your cart is empty"
            message="Add some computer parts to see them here."
            actionLabel="Browse products"
            actionTo="/"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell">
      <div className="container">
        <div className="page-heading page-heading-row">
          <div>
            <h1>Your cart</h1>
            <p>Cart items are saved in this browser.</p>
          </div>
          <button type="button" className="text-btn" onClick={clearCart}>
            Clear cart
          </button>
        </div>

        {error ? (
          <ErrorState
            title="Couldn't load your cart"
            message={error}
            onRetry={() => setRetryKey((key) => key + 1)}
          />
        ) : loading ? (
          <LoadingState label="Loading cart items..." />
        ) : (
          <div className="cart-layout">
            <div className="cart-items">
              {entries.map((entry) => {
                const product = productsById[entry.productId];
                if (!product) {
                  if (missingIds.includes(entry.productId)) {
                    return (
                      <div className="cart-item cart-item-missing" key={entry.productId}>
                        <div className="cart-item-info">
                          <strong>Product no longer available</strong>
                          <span>This listing was removed by its seller.</span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => removeItem(entry.productId)}
                        >
                          Remove
                        </button>
                      </div>
                    );
                  }
                  return null;
                }

                const meta = getCategoryMeta(product.category);
                const maxQty = Math.max(1, Math.min(product.stock, 99));
                const stockWarning = product.stock <= 0
                  ? "Out of stock"
                  : entry.qty > product.stock
                    ? `Only ${product.stock} available`
                    : "";

                return (
                  <div className="cart-item" key={product.id}>
                    <Link
                      to={`/products/${product.id}`}
                      className="cart-thumb"
                      style={{ background: meta.gradient }}
                    >
                      <ProductImage
                        src={product.image_url}
                        alt={product.name}
                        fallback={meta.short}
                      />
                    </Link>
                    <div className="cart-item-info">
                      <Link to={`/products/${product.id}`} className="cart-item-name">
                        {product.name}
                      </Link>
                      <span className="cart-item-meta">
                        {product.category} · {product.seller_name}
                      </span>
                      <span className="cart-item-unit">{formatPrice(product.price)} each</span>
                      {stockWarning && <span className="stock-warning">{stockWarning}</span>}
                    </div>
                    <div className="cart-item-controls">
                      <div className="qty-control" aria-label={`Quantity for ${product.name}`}>
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() =>
                            setQuantity(product.id, entry.qty - 1, product.stock)
                          }
                          disabled={entry.qty <= 1}
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min="1"
                          max={maxQty}
                          value={entry.qty}
                          aria-label="Quantity"
                          onChange={(event) => {
                            const next = parseInt(event.target.value, 10);
                            if (!Number.isNaN(next)) {
                              setQuantity(product.id, next, product.stock);
                            }
                          }}
                        />
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() =>
                            setQuantity(product.id, entry.qty + 1, product.stock)
                          }
                          disabled={entry.qty >= maxQty || product.stock <= 0}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="text-btn text-btn-danger"
                        onClick={() => removeItem(product.id)}
                      >
                        Remove
                      </button>
                    </div>
                    <div className="cart-line-total">
                      {formatPrice(Number(product.price) * entry.qty)}
                    </div>
                  </div>
                );
              })}
            </div>

            <aside className="panel cart-summary">
              <h2>Order summary</h2>
              <div className="summary-row">
                <span>Items</span>
                <span>{itemCount}</span>
              </div>
              <div className="summary-row summary-total">
                <span>Total</span>
                <strong>{formatPrice(total)}</strong>
              </div>
              <p className="summary-note">
                Checkout and payments are not included in this MVP. Your cart total is for
                reference only.
              </p>
              <Link to="/" className="btn btn-primary btn-block">
                Continue shopping
              </Link>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
