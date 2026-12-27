import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiGet, apiPost } from "../api/client.js";
import ProductImage from "../components/ProductImage.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { initials } from "../utils/format.js";

const REASONS = [
  { value: "fraud", label: "Fraud or scam" },
  { value: "counterfeit", label: "Counterfeit goods" },
  { value: "abuse", label: "Abuse or harassment" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Other terms breach" },
];

export default function ReportSellerPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedSellerId = searchParams.get("seller_id") || "";

  const [sellers, setSellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  const [form, setForm] = useState({
    target_user_id: requestedSellerId,
    reason: "fraud",
    description: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    apiGet("/reports/sellers", { signal: controller.signal })
      .then((data) => setSellers(data))
      .catch((err) => {
        if (err.name !== "AbortError") setLoadError(err.message || "Unable to load sellers.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [retryKey]);

  useEffect(() => {
    if (requestedSellerId && sellers.some((seller) => String(seller.id) === requestedSellerId)) {
      setForm((current) => ({ ...current, target_user_id: requestedSellerId }));
    }
  }, [requestedSellerId, sellers]);

  const selectedSeller = useMemo(
    () => sellers.find((seller) => String(seller.id) === String(form.target_user_id)) || null,
    [sellers, form.target_user_id]
  );

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
    setSuccess(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess(null);
    if (!form.target_user_id) return setError("Choose a seller to report.");
    if (form.description.trim().length < 10) {
      return setError("Please describe the issue in at least 10 characters.");
    }
    setSubmitting(true);
    try {
      const report = await apiPost("/reports", {
        target_user_id: Number(form.target_user_id),
        reason: form.reason,
        description: form.description.trim(),
      });
      setSuccess(report);
      setForm((current) => ({ ...current, description: "" }));
    } catch (err) {
      setError(err.message || "Unable to submit report.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-shell">
      <div className="container container-narrow">
        <div className="page-heading">
          <h1>Report a seller</h1>
          <p>
            Customers and sellers can report seller accounts that breach marketplace rules.
            Administrators review every report and may issue strikes or ban repeat offenders.
          </p>
        </div>

        <div className="report-layout">
          <form className="panel report-form" onSubmit={handleSubmit} noValidate>
            <h2>Submit a report</h2>
            <p className="report-guidance">
              Reports can only target seller accounts — administrators and customer accounts are
              not reportable. Signed in as <strong>{user?.full_name}</strong> ({user?.role}).
            </p>

            {loading ? (
              <LoadingState label="Loading sellers..." />
            ) : loadError ? (
              <ErrorState
                title="Couldn't load sellers"
                message={loadError}
                onRetry={() => setRetryKey((key) => key + 1)}
              />
            ) : sellers.length === 0 ? (
              <EmptyState
                title="No sellers available to report"
                message="There are no other seller accounts you can report right now."
              />
            ) : (
              <>
                <div className="field">
                  <label htmlFor="report-seller">Seller account</label>
                  <select
                    id="report-seller"
                    value={form.target_user_id}
                    onChange={(event) => update("target_user_id", event.target.value)}
                    required
                  >
                    <option value="">Select a seller...</option>
                    {sellers.map((seller) => (
                      <option key={seller.id} value={seller.id}>
                        {seller.shop_name
                          ? `${seller.shop_name} — ${seller.full_name}`
                          : seller.full_name}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedSeller && (
                  <div className="report-seller-preview">
                    <span className="avatar avatar-lg">
                      <ProductImage
                        src={selectedSeller.avatar_url}
                        alt=""
                        fallback={initials(selectedSeller.full_name)}
                      />
                    </span>
                    <div>
                      <strong>{selectedSeller.shop_name || selectedSeller.full_name}</strong>
                      <span>{selectedSeller.full_name}</span>
                    </div>
                  </div>
                )}

                <div className="field">
                  <label htmlFor="report-reason">Reason</label>
                  <select
                    id="report-reason"
                    value={form.reason}
                    onChange={(event) => update("reason", event.target.value)}
                  >
                    {REASONS.map((reason) => (
                      <option key={reason.value} value={reason.value}>
                        {reason.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="report-description">What happened?</label>
                  <textarea
                    id="report-description"
                    rows={5}
                    maxLength={2000}
                    value={form.description}
                    onChange={(event) => update("description", event.target.value)}
                    placeholder="Describe the breach with enough detail for an administrator to review it (minimum 10 characters)."
                    required
                  />
                  <span className="upload-hint">{form.description.trim().length}/2000 characters</span>
                </div>

                {error && (
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                )}

                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? "Submitting..." : "Submit report"}
                </button>
              </>
            )}
          </form>

          <aside className="panel report-side">
            <h2>How reports are handled</h2>
            {success ? (
              <p className="form-success" role="status">
                Report #{success.id} submitted against{" "}
                {success.target?.shop_name || success.target?.full_name}. An administrator will
                review it.
              </p>
            ) : (
              <p className="report-guidance">
                Your report is sent to the admin review queue. Admins can dismiss it or uphold it
                and add a strike to the seller account. Repeated strikes and serious breaches can
                lead to a ban.
              </p>
            )}
            <ul className="report-rules">
              <li>Only seller accounts can be reported.</li>
              <li>Include specific details — false reports may be dismissed.</li>
              <li>You can&apos;t submit a second pending report against the same seller.</li>
            </ul>
            {user?.role === "customer" && (
              <Link to="/" className="btn btn-secondary btn-block">
                Back to shop
              </Link>
            )}
            {user?.role === "seller" && (
              <Link to="/seller" className="btn btn-secondary btn-block">
                Back to seller dashboard
              </Link>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
