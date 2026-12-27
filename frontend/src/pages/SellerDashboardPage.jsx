import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiDelete, apiGet, apiPatch, apiPost } from "../api/client.js";
import ProductForm from "../components/ProductForm.jsx";
import ProductImage from "../components/ProductImage.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { formatDate, formatPrice, getCategoryMeta, initials } from "../utils/format.js";

function StatCard({ label, value, hint }) {
  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}

export default function SellerDashboardPage() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState("");
  const [sales, setSales] = useState([]);
  const [salesTotal, setSalesTotal] = useState(0);
  const [salesPage, setSalesPage] = useState(1);
  const [salesHasMore, setSalesHasMore] = useState(false);
  const [salesLoading, setSalesLoading] = useState(true);
  const [salesError, setSalesError] = useState("");
  const [salesLoadingMore, setSalesLoadingMore] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    apiGet("/seller/products?page=1&limit=24", { signal: controller.signal })
      .then((data) => {
        setProducts(data.items);
        setTotal(data.total);
        setPage(data.page);
        setHasMore(data.has_more);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message || "Unable to load your products.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [retryKey]);

  useEffect(() => {
    const controller = new AbortController();
    setStatsError("");
    apiGet("/seller/stats", { signal: controller.signal })
      .then((data) => setStats(data))
      .catch((err) => {
        if (err.name !== "AbortError") setStatsError(err.message || "Unable to load sales stats.");
      });
    return () => controller.abort();
  }, [retryKey]);

  useEffect(() => {
    const controller = new AbortController();
    setSalesLoading(true);
    setSalesError("");
    apiGet("/seller/sales?page=1&limit=12", { signal: controller.signal })
      .then((data) => {
        setSales(data.items);
        setSalesTotal(data.total);
        setSalesPage(data.page);
        setSalesHasMore(data.has_more);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setSalesError(err.message || "Unable to load sales history.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setSalesLoading(false);
      });
    return () => controller.abort();
  }, [retryKey]);

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const data = await apiGet(`/seller/products?page=${page + 1}&limit=24`);
      setProducts((current) => [...current, ...data.items]);
      setPage(data.page);
      setHasMore(data.has_more);
      setTotal(data.total);
    } catch (err) {
      setActionError(err.message || "Unable to load more products.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function loadMoreSales() {
    if (salesLoadingMore || !salesHasMore) return;
    setSalesLoadingMore(true);
    try {
      const data = await apiGet(`/seller/sales?page=${salesPage + 1}&limit=12`);
      setSales((current) => [...current, ...data.items]);
      setSalesPage(data.page);
      setSalesHasMore(data.has_more);
      setSalesTotal(data.total);
    } catch (err) {
      setSalesError(err.message || "Unable to load more sales.");
    } finally {
      setSalesLoadingMore(false);
    }
  }

  function openCreateForm() {
    setEditing(null);
    setFormError("");
    setNotice("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openEditForm(product) {
    setEditing(product);
    setFormError("");
    setActionError("");
    setNotice("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setFormError("");
  }

  async function handleFormSubmit(payload) {
    setSaving(true);
    setFormError("");
    setActionError("");
    setNotice("");
    try {
      if (editing) {
        const updated = await apiPatch(`/seller/products/${editing.id}`, payload);
        setProducts((current) =>
          current.map((product) => (product.id === updated.id ? updated : product))
        );
        setNotice(`Updated "${updated.name}".`);
      } else {
        const created = await apiPost("/seller/products", payload);
        setProducts((current) => [created, ...current]);
        setTotal((current) => current + 1);
        setNotice(`Published "${created.name}".`);
      }
      closeForm();
    } catch (err) {
      setFormError(err.message || "Unable to save product.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(product) {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) return;
    setDeletingId(product.id);
    setActionError("");
    setNotice("");
    try {
      await apiDelete(`/seller/products/${product.id}`);
      setProducts((current) => current.filter((item) => item.id !== product.id));
      setTotal((current) => Math.max(0, current - 1));
      setNotice(`Removed "${product.name}".`);
      if (editing?.id === product.id) closeForm();
    } catch (err) {
      setActionError(err.message || "Unable to delete product.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="page-shell">
      <div className="container">
        <div className="page-heading page-heading-row">
          <div className="seller-heading">
            <span className="avatar avatar-lg">
              <ProductImage
                src={user.avatar_url}
                alt=""
                fallback={initials(user.full_name)}
              />
            </span>
            <div>
              <h1>Seller dashboard</h1>
              <p>
                {user.shop_name ? `${user.shop_name} — ` : ""}track sales, manage listings and
                keep your shop photo up to date.
              </p>
            </div>
          </div>
          <div className="heading-actions">
            <Link to="/profile" className="btn btn-secondary btn-sm">
              Shop profile
            </Link>
            <Link to="/report" className="btn btn-secondary btn-sm">
              Report a seller
            </Link>
            {!showForm && (
              <button type="button" className="btn btn-primary" onClick={openCreateForm}>
                + Add product
              </button>
            )}
          </div>
        </div>

        {notice && (
          <p className="form-success banner" role="status">
            {notice}
          </p>
        )}
        {actionError && (
          <p className="form-error banner" role="alert">
            {actionError}
          </p>
        )}

        <section className="stats-grid" aria-label="Sales statistics">
          {statsError ? (
            <p className="form-error banner stat-error" role="alert">
              {statsError}
            </p>
          ) : (
            <>
              <StatCard
                label="Completed sales"
                value={stats ? stats.total_sales : "—"}
                hint="Recorded sell history entries"
              />
              <StatCard
                label="Total revenue"
                value={stats ? formatPrice(stats.total_revenue) : "—"}
                hint="Lifetime value of recorded sales"
              />
              <StatCard
                label="Units sold"
                value={stats ? stats.units_sold : "—"}
                hint="Total item quantity sold"
              />
              <StatCard
                label="Listings"
                value={stats ? stats.products_count : total || "—"}
                hint="Products in your shop"
              />
            </>
          )}
        </section>

        {showForm && (
          <ProductForm
            key={editing ? `edit-${editing.id}` : "new"}
            initial={editing}
            onSubmit={handleFormSubmit}
            onCancel={closeForm}
            saving={saving}
            serverError={formError}
          />
        )}

        <section className="section" aria-labelledby="my-listings-title">
          <div className="section-head">
            <h2 id="my-listings-title">My listings ({total})</h2>
          </div>

          {loading ? (
            <LoadingState label="Loading your products..." />
          ) : error ? (
            <ErrorState
              title="Couldn't load your listings"
              message={error}
              onRetry={() => setRetryKey((key) => key + 1)}
            />
          ) : products.length === 0 ? (
            <EmptyState
              title="No products yet"
              message="Publish your first computer part so customers can find it in the catalog."
              actionLabel="Add your first product"
              onAction={openCreateForm}
            />
          ) : (
            <>
              <div className="listing-list">
                {products.map((product) => {
                  const meta = getCategoryMeta(product.category);
                  const outOfStock = product.stock <= 0;
                  return (
                    <article className="listing-row" key={product.id}>
                      <span
                        className="listing-thumb"
                        style={{ background: meta.gradient }}
                      >
                        <ProductImage
                          src={product.image_url}
                          alt={product.name}
                          fallback={meta.short}
                        />
                      </span>
                      <div className="listing-info">
                        <span className="listing-name">{product.name}</span>
                        <span className="listing-meta">
                          {product.category} · ★ {product.rating.toFixed(1)} ·{" "}
                          <span className={outOfStock ? "text-danger" : ""}>
                            {outOfStock ? "Out of stock" : `${product.stock} in stock`}
                          </span>
                        </span>
                      </div>
                      <div className="listing-price">{formatPrice(product.price)}</div>
                      <div className="listing-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditForm(product)}
                        >
                          Edit / photo
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => handleDelete(product)}
                          disabled={deletingId === product.id}
                        >
                          {deletingId === product.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
              {hasMore && (
                <div className="pagination">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={loadMore}
                    disabled={loadingMore}
                  >
                    {loadingMore ? "Loading..." : "Load more"}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        <section className="section" aria-labelledby="sales-history-title">
          <div className="section-head">
            <h2 id="sales-history-title">Sell history ({salesTotal})</h2>
            <span className="section-note">Recent sold items from your shop</span>
          </div>

          {salesLoading ? (
            <LoadingState label="Loading sales history..." />
          ) : salesError ? (
            <ErrorState
              title="Couldn't load sales history"
              message={salesError}
              onRetry={() => setRetryKey((key) => key + 1)}
            />
          ) : sales.length === 0 ? (
            <EmptyState
              title="No sales recorded yet"
              message="Completed sales for your listings will appear here."
            />
          ) : (
            <>
              <div className="sales-list">
                {sales.map((sale) => (
                  <article className="sale-row" key={sale.id}>
                    <div className="sale-main">
                      <strong>{sale.product_name}</strong>
                      <span className="listing-meta">
                        {sale.category || "PC Parts"} · Buyer: {sale.buyer_name} ·{" "}
                        {formatDate(sale.sold_at)}
                      </span>
                    </div>
                    <div className="sale-figures">
                      <span className="sale-qty">
                        {sale.quantity} × {formatPrice(sale.unit_price)}
                      </span>
                      <strong className="sale-total">{formatPrice(sale.total_amount)}</strong>
                    </div>
                  </article>
                ))}
              </div>
              {salesHasMore && (
                <div className="pagination">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={loadMoreSales}
                    disabled={salesLoadingMore}
                  >
                    {salesLoadingMore ? "Loading..." : "Load more sales"}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
