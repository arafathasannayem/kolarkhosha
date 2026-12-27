import { useEffect, useState } from "react";
import { apiDelete, apiGet, apiPatch } from "../api/client.js";
import ProductImage from "../components/ProductImage.jsx";
import { ErrorState, LoadingState } from "../components/StateViews.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { formatDate, formatPrice, getCategoryMeta, initials } from "../utils/format.js";

const ROLES = ["customer", "seller", "admin"];
const REPORT_REASON_LABELS = {
  fraud: "Fraud or scam",
  counterfeit: "Counterfeit goods",
  abuse: "Abuse or harassment",
  spam: "Spam",
  other: "Other",
};

function StatCard({ label, value, hint }) {
  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}

function UserAvatar({ user }) {
  return (
    <span className="avatar">
      <ProductImage src={user.avatar_url} alt="" fallback={initials(user.full_name)} />
    </span>
  );
}

export default function AdminPage() {
  const { user: currentUser } = useAuth();
  const [tab, setTab] = useState("users");

  // Overview stats
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState("");
  const [statsRetry, setStatsRetry] = useState(0);

  // Users management state
  const [users, setUsers] = useState([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersPage, setUsersPage] = useState(1);
  const [usersHasMore, setUsersHasMore] = useState(false);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersLoadingMore, setUsersLoadingMore] = useState(false);
  const [usersError, setUsersError] = useState("");
  const [usersRetry, setUsersRetry] = useState(0);
  const [userSearchInput, setUserSearchInput] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [roleDrafts, setRoleDrafts] = useState({});
  const [roleSavingId, setRoleSavingId] = useState(null);
  const [banSavingId, setBanSavingId] = useState(null);
  const [usersNotice, setUsersNotice] = useState("");
  const [roleError, setRoleError] = useState("");

  // Reports state
  const [reportStatus, setReportStatus] = useState("pending");
  const [reports, setReports] = useState([]);
  const [reportsTotal, setReportsTotal] = useState(0);
  const [reportsPage, setReportsPage] = useState(1);
  const [reportsHasMore, setReportsHasMore] = useState(false);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsLoadingMore, setReportsLoadingMore] = useState(false);
  const [reportsError, setReportsError] = useState("");
  const [reportsRetry, setReportsRetry] = useState(0);
  const [reportNotes, setReportNotes] = useState({});
  const [reportSavingId, setReportSavingId] = useState(null);
  const [reportsNotice, setReportsNotice] = useState("");
  const [reportActionError, setReportActionError] = useState("");

  // Products moderation state
  const [products, setProducts] = useState([]);
  const [productsTotal, setProductsTotal] = useState(0);
  const [productsPage, setProductsPage] = useState(1);
  const [productsHasMore, setProductsHasMore] = useState(false);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsLoadingMore, setProductsLoadingMore] = useState(false);
  const [productsError, setProductsError] = useState("");
  const [productsRetry, setProductsRetry] = useState(0);
  const [productSearchInput, setProductSearchInput] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [deletingProductId, setDeletingProductId] = useState(null);
  const [productsNotice, setProductsNotice] = useState("");
  const [productActionError, setProductActionError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setStatsError("");
    apiGet("/admin/stats", { signal: controller.signal })
      .then((data) => setStats(data))
      .catch((err) => {
        if (err.name !== "AbortError") setStatsError(err.message || "Unable to load overview stats.");
      });
    return () => controller.abort();
  }, [statsRetry]);

  useEffect(() => {
    if (tab !== "users") return undefined;
    const controller = new AbortController();
    setUsersLoading(true);
    setUsersError("");
    const query = new URLSearchParams({ page: "1", limit: "25" });
    if (userSearch) query.set("search", userSearch);
    apiGet(`/admin/users?${query.toString()}`, { signal: controller.signal })
      .then((data) => {
        setUsers(data.items);
        setUsersTotal(data.total);
        setUsersPage(data.page);
        setUsersHasMore(data.has_more);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setUsersError(err.message || "Unable to load users.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setUsersLoading(false);
      });
    return () => controller.abort();
  }, [tab, userSearch, usersRetry]);

  useEffect(() => {
    if (tab !== "reports") return undefined;
    const controller = new AbortController();
    setReportsLoading(true);
    setReportsError("");
    const query = new URLSearchParams({ page: "1", limit: "25", status: reportStatus });
    apiGet(`/admin/reports?${query.toString()}`, { signal: controller.signal })
      .then((data) => {
        setReports(data.items);
        setReportsTotal(data.total);
        setReportsPage(data.page);
        setReportsHasMore(data.has_more);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setReportsError(err.message || "Unable to load reports.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setReportsLoading(false);
      });
    return () => controller.abort();
  }, [tab, reportStatus, reportsRetry]);

  useEffect(() => {
    if (tab !== "products") return undefined;
    const controller = new AbortController();
    setProductsLoading(true);
    setProductsError("");
    const query = new URLSearchParams({ page: "1", limit: "24" });
    if (productSearch) query.set("search", productSearch);
    apiGet(`/admin/products?${query.toString()}`, { signal: controller.signal })
      .then((data) => {
        setProducts(data.items);
        setProductsTotal(data.total);
        setProductsPage(data.page);
        setProductsHasMore(data.has_more);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setProductsError(err.message || "Unable to load products.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setProductsLoading(false);
      });
    return () => controller.abort();
  }, [tab, productSearch, productsRetry]);

  async function loadMoreUsers() {
    if (usersLoadingMore || !usersHasMore) return;
    setUsersLoadingMore(true);
    try {
      const query = new URLSearchParams({ page: String(usersPage + 1), limit: "25" });
      if (userSearch) query.set("search", userSearch);
      const data = await apiGet(`/admin/users?${query.toString()}`);
      setUsers((current) => [...current, ...data.items]);
      setUsersPage(data.page);
      setUsersHasMore(data.has_more);
      setUsersTotal(data.total);
    } catch (err) {
      setRoleError(err.message || "Unable to load more users.");
    } finally {
      setUsersLoadingMore(false);
    }
  }

  async function loadMoreReports() {
    if (reportsLoadingMore || !reportsHasMore) return;
    setReportsLoadingMore(true);
    try {
      const query = new URLSearchParams({
        page: String(reportsPage + 1),
        limit: "25",
        status: reportStatus,
      });
      const data = await apiGet(`/admin/reports?${query.toString()}`);
      setReports((current) => [...current, ...data.items]);
      setReportsPage(data.page);
      setReportsHasMore(data.has_more);
      setReportsTotal(data.total);
    } catch (err) {
      setReportActionError(err.message || "Unable to load more reports.");
    } finally {
      setReportsLoadingMore(false);
    }
  }

  async function loadMoreProducts() {
    if (productsLoadingMore || !productsHasMore) return;
    setProductsLoadingMore(true);
    try {
      const query = new URLSearchParams({ page: String(productsPage + 1), limit: "24" });
      if (productSearch) query.set("search", productSearch);
      const data = await apiGet(`/admin/products?${query.toString()}`);
      setProducts((current) => [...current, ...data.items]);
      setProductsPage(data.page);
      setProductsHasMore(data.has_more);
      setProductsTotal(data.total);
    } catch (err) {
      setProductActionError(err.message || "Unable to load more products.");
    } finally {
      setProductsLoadingMore(false);
    }
  }

  async function saveRole(userRow) {
    const nextRole = roleDrafts[userRow.id];
    if (!nextRole || nextRole === userRow.role) return;
    setRoleSavingId(userRow.id);
    setRoleError("");
    setUsersNotice("");
    try {
      const updated = await apiPatch(`/admin/users/${userRow.id}/role`, { role: nextRole });
      setUsers((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setRoleDrafts((current) => {
        const next = { ...current };
        delete next[userRow.id];
        return next;
      });
      setUsersNotice(`Changed ${updated.email} to ${updated.role}.`);
    } catch (err) {
      setRoleError(err.message || "Unable to update role.");
    } finally {
      setRoleSavingId(null);
    }
  }

  async function toggleBan(userRow) {
    let reason = null;
    if (!userRow.is_banned) {
      reason = window.prompt(
        `Ban ${userRow.full_name} (${userRow.email})?\n\nEnter a reason shown to administrators:`,
        "Terms of service violation"
      );
      if (reason === null) return;
      reason = reason.trim() || null;
    }
    setBanSavingId(userRow.id);
    setRoleError("");
    setUsersNotice("");
    try {
      const updated = await apiPatch(`/admin/users/${userRow.id}/ban`, {
        banned: !userRow.is_banned,
        reason,
      });
      setUsers((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setUsersNotice(
        updated.is_banned ? `Banned ${updated.email}.` : `Unbanned ${updated.email}.`
      );
      setStatsRetry((key) => key + 1);
    } catch (err) {
      setRoleError(err.message || "Unable to update ban status.");
    } finally {
      setBanSavingId(null);
    }
  }

  async function reviewReport(report, action) {
    setReportSavingId(report.id);
    setReportActionError("");
    setReportsNotice("");
    try {
      const note = (reportNotes[report.id] || "").trim() || null;
      const updated = await apiPatch(`/admin/reports/${report.id}`, { action, note });
      setReports((current) =>
        current.map((item) => (item.id === updated.id ? updated : item))
      );
      setReportsNotice(
        action === "strike"
          ? `Strike issued to ${updated.target.shop_name || updated.target.full_name}.`
          : `Report against ${updated.target.shop_name || updated.target.full_name} dismissed.`
      );
      setStatsRetry((key) => key + 1);
    } catch (err) {
      setReportActionError(err.message || "Unable to review report.");
    } finally {
      setReportSavingId(null);
    }
  }

  async function deleteProduct(product) {
    if (!window.confirm(`Remove "${product.name}" from the marketplace?`)) return;
    setDeletingProductId(product.id);
    setProductActionError("");
    setProductsNotice("");
    try {
      await apiDelete(`/admin/products/${product.id}`);
      setProducts((current) => current.filter((item) => item.id !== product.id));
      setProductsTotal((current) => Math.max(0, current - 1));
      setProductsNotice(`Removed "${product.name}".`);
      setStatsRetry((key) => key + 1);
    } catch (err) {
      setProductActionError(err.message || "Unable to remove product.");
    } finally {
      setDeletingProductId(null);
    }
  }

  return (
    <div className="page-shell">
      <div className="container">
        <div className="page-heading">
          <h1>Admin dashboard</h1>
          <p>
            Review reported sellers, issue strikes, ban rule-breaking accounts and moderate the
            marketplace.
          </p>
        </div>

        <section className="stats-grid" aria-label="Admin overview">
          {statsError ? (
            <p className="form-error banner stat-error" role="alert">
              {statsError}
            </p>
          ) : (
            <>
              <StatCard label="Total users" value={stats ? stats.total_users : "—"} />
              <StatCard label="Banned accounts" value={stats ? stats.banned_users : "—"} />
              <StatCard
                label="Pending reports"
                value={stats ? stats.pending_reports : "—"}
                hint={stats ? `${stats.total_reports} total report(s)` : undefined}
              />
              <StatCard label="Marketplace products" value={stats ? stats.total_products : "—"} />
            </>
          )}
        </section>

        <div className="admin-tabs" role="tablist" aria-label="Admin sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "users"}
            className={`admin-tab${tab === "users" ? " active" : ""}`}
            onClick={() => setTab("users")}
          >
            Users
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "reports"}
            className={`admin-tab${tab === "reports" ? " active" : ""}`}
            onClick={() => setTab("reports")}
          >
            Reports{stats?.pending_reports ? ` (${stats.pending_reports})` : ""}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "products"}
            className={`admin-tab${tab === "products" ? " active" : ""}`}
            onClick={() => setTab("products")}
          >
            Products
          </button>
        </div>

        {tab === "users" && (
          <section className="panel admin-panel" role="tabpanel" aria-label="Users">
            <div className="admin-toolbar">
              <form
                className="inline-search"
                onSubmit={(event) => {
                  event.preventDefault();
                  setUserSearch(userSearchInput.trim());
                }}
              >
                <input
                  type="search"
                  value={userSearchInput}
                  onChange={(event) => setUserSearchInput(event.target.value)}
                  placeholder="Search users by name, email or shop"
                  aria-label="Search users"
                />
                <button type="submit" className="btn btn-secondary btn-sm">
                  Search
                </button>
              </form>
              <span className="admin-count">{usersTotal} user(s)</span>
            </div>

            {usersNotice && (
              <p className="form-success banner" role="status">
                {usersNotice}
              </p>
            )}
            {roleError && (
              <p className="form-error banner" role="alert">
                {roleError}
              </p>
            )}

            {usersLoading ? (
              <LoadingState label="Loading users..." />
            ) : usersError ? (
              <ErrorState
                title="Couldn't load users"
                message={usersError}
                onRetry={() => setUsersRetry((key) => key + 1)}
              />
            ) : users.length === 0 ? (
              <p className="empty-note">No users match this search.</p>
            ) : (
              <div className="admin-list">
                {users.map((userRow) => {
                  const isSelf = userRow.id === currentUser.id;
                  const draftRole = roleDrafts[userRow.id] ?? userRow.role;
                  const changed = draftRole !== userRow.role;
                  return (
                    <article className="admin-row user-row" key={userRow.id}>
                      <div className="user-identity">
                        <UserAvatar user={userRow} />
                        <div>
                          <strong>
                            {userRow.full_name}
                            {isSelf ? " (you)" : ""}
                          </strong>
                          <span>{userRow.email}</span>
                          {userRow.shop_name && <span>Shop: {userRow.shop_name}</span>}
                          <span className="user-flags">
                            {userRow.is_banned && (
                              <span className="status-pill status-danger">Banned</span>
                            )}
                            {(userRow.strike_count || 0) > 0 && (
                              <span className="status-pill status-warn">
                                {userRow.strike_count} strike
                                {userRow.strike_count === 1 ? "" : "s"}
                              </span>
                            )}
                            {userRow.is_banned && userRow.ban_reason && (
                              <span className="flag-note">Reason: {userRow.ban_reason}</span>
                            )}
                          </span>
                        </div>
                      </div>
                      <div className="role-controls">
                        <select
                          value={draftRole}
                          aria-label={`Role for ${userRow.email}`}
                          disabled={isSelf || roleSavingId === userRow.id}
                          onChange={(event) =>
                            setRoleDrafts((current) => ({
                              ...current,
                              [userRow.id]: event.target.value,
                            }))
                          }
                        >
                          {ROLES.map((role) => (
                            <option key={role} value={role}>
                              {role}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => saveRole(userRow)}
                          disabled={isSelf || !changed || roleSavingId === userRow.id}
                        >
                          {roleSavingId === userRow.id ? "Saving..." : "Update"}
                        </button>
                        {!isSelf && (
                          <button
                            type="button"
                            className={`btn btn-sm ${
                              userRow.is_banned ? "btn-secondary" : "btn-danger-ghost"
                            }`}
                            onClick={() => toggleBan(userRow)}
                            disabled={banSavingId === userRow.id}
                          >
                            {banSavingId === userRow.id
                              ? "Saving..."
                              : userRow.is_banned
                                ? "Unban"
                                : "Ban"}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            {usersHasMore && (
              <div className="pagination">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={loadMoreUsers}
                  disabled={usersLoadingMore}
                >
                  {usersLoadingMore ? "Loading..." : "Load more users"}
                </button>
              </div>
            )}
          </section>
        )}

        {tab === "reports" && (
          <section className="panel admin-panel" role="tabpanel" aria-label="Reports">
            <div className="admin-toolbar">
              <div className="report-filter">
                <label htmlFor="report-status-filter">Status</label>
                <select
                  id="report-status-filter"
                  value={reportStatus}
                  onChange={(event) => {
                    setReportsNotice("");
                    setReportActionError("");
                    setReportStatus(event.target.value);
                  }}
                >
                  <option value="pending">Pending review</option>
                  <option value="upheld">Upheld (strike issued)</option>
                  <option value="dismissed">Dismissed</option>
                  <option value="all">All reports</option>
                </select>
              </div>
              <span className="admin-count">{reportsTotal} report(s)</span>
            </div>

            {reportsNotice && (
              <p className="form-success banner" role="status">
                {reportsNotice}
              </p>
            )}
            {reportActionError && (
              <p className="form-error banner" role="alert">
                {reportActionError}
              </p>
            )}

            {reportsLoading ? (
              <LoadingState label="Loading reports..." />
            ) : reportsError ? (
              <ErrorState
                title="Couldn't load reports"
                message={reportsError}
                onRetry={() => setReportsRetry((key) => key + 1)}
              />
            ) : reports.length === 0 ? (
              <p className="empty-note">No reports in this queue.</p>
            ) : (
              <div className="report-list">
                {reports.map((report) => {
                  const target = report.target;
                  return (
                    <article className="report-card" key={report.id}>
                      <div className="report-head">
                        <div className="user-identity">
                          <UserAvatar user={target} />
                          <div>
                            <strong>
                              {target.shop_name || target.full_name}
                              {target.shop_name && (
                                <span className="report-owner"> · {target.full_name}</span>
                              )}
                            </strong>
                            <span>{target.email}</span>
                            <span className="user-flags">
                              <span className="status-pill status-neutral">
                                {target.strike_count || 0} strike
                                {(target.strike_count || 0) === 1 ? "" : "s"}
                              </span>
                              {target.is_banned && (
                                <span className="status-pill status-danger">Banned</span>
                              )}
                              {target.is_banned && target.ban_reason && (
                                <span className="flag-note">Reason: {target.ban_reason}</span>
                              )}
                            </span>
                          </div>
                        </div>
                        <span className={`status-pill status-${report.status}`}>
                          {report.status === "upheld"
                            ? "Upheld"
                            : report.status === "dismissed"
                              ? "Dismissed"
                              : "Pending"}
                        </span>
                      </div>

                      <div className="report-details">
                        <p>
                          <strong>Reason:</strong>{" "}
                          {REPORT_REASON_LABELS[report.reason] || report.reason}
                        </p>
                        <p>
                          <strong>Reported by:</strong> {report.reporter_name}
                          {report.reporter ? ` (${report.reporter.email})` : ""}
                        </p>
                        <p>
                          <strong>Submitted:</strong> {formatDate(report.created_at, true)}
                        </p>
                        <p className="report-description">{report.description}</p>
                        {report.review_note && (
                          <p>
                            <strong>Review note:</strong> {report.review_note}
                          </p>
                        )}
                        {report.reviewed_at && (
                          <p>
                            <strong>Reviewed:</strong> {formatDate(report.reviewed_at, true)}
                          </p>
                        )}
                      </div>

                      {report.status === "pending" && (
                        <div className="report-review">
                          <label htmlFor={`report-note-${report.id}`}>
                            Add a strike to this seller or dismiss the report
                          </label>
                          <textarea
                            id={`report-note-${report.id}`}
                            rows={2}
                            maxLength={1000}
                            value={reportNotes[report.id] || ""}
                            onChange={(event) =>
                              setReportNotes((current) => ({
                                ...current,
                                [report.id]: event.target.value,
                              }))
                            }
                            placeholder="Review note (optional)"
                          />
                          <div className="report-actions">
                            <button
                              type="button"
                              className="btn btn-danger-ghost btn-sm"
                              onClick={() => reviewReport(report, "strike")}
                              disabled={reportSavingId === report.id}
                            >
                              {reportSavingId === report.id ? "Saving..." : "Issue strike"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => reviewReport(report, "dismiss")}
                              disabled={reportSavingId === report.id}
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
            {reportsHasMore && (
              <div className="pagination">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={loadMoreReports}
                  disabled={reportsLoadingMore}
                >
                  {reportsLoadingMore ? "Loading..." : "Load more reports"}
                </button>
              </div>
            )}
          </section>
        )}

        {tab === "products" && (
          <section className="panel admin-panel" role="tabpanel" aria-label="Products">
            <div className="admin-toolbar">
              <form
                className="inline-search"
                onSubmit={(event) => {
                  event.preventDefault();
                  setProductSearch(productSearchInput.trim());
                }}
              >
                <input
                  type="search"
                  value={productSearchInput}
                  onChange={(event) => setProductSearchInput(event.target.value)}
                  placeholder="Search products by name or category"
                  aria-label="Search products"
                />
                <button type="submit" className="btn btn-secondary btn-sm">
                  Search
                </button>
              </form>
              <span className="admin-count">{productsTotal} product(s)</span>
            </div>

            {productsNotice && (
              <p className="form-success banner" role="status">
                {productsNotice}
              </p>
            )}
            {productActionError && (
              <p className="form-error banner" role="alert">
                {productActionError}
              </p>
            )}

            {productsLoading ? (
              <LoadingState label="Loading products..." />
            ) : productsError ? (
              <ErrorState
                title="Couldn't load products"
                message={productsError}
                onRetry={() => setProductsRetry((key) => key + 1)}
              />
            ) : products.length === 0 ? (
              <p className="empty-note">No products match this search.</p>
            ) : (
              <div className="admin-list">
                {products.map((product) => {
                  const meta = getCategoryMeta(product.category);
                  return (
                    <article className="admin-row product-row" key={product.id}>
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
                        <strong>{product.name}</strong>
                        <span>
                          {product.category} · by {product.seller_name}
                        </span>
                      </div>
                      <div className="listing-price">{formatPrice(product.price)}</div>
                      <div className="listing-stock">
                        {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
                      </div>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => deleteProduct(product)}
                        disabled={deletingProductId === product.id}
                      >
                        {deletingProductId === product.id ? "Removing..." : "Remove"}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
            {productsHasMore && (
              <div className="pagination">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={loadMoreProducts}
                  disabled={productsLoadingMore}
                >
                  {productsLoadingMore ? "Loading..." : "Load more products"}
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
