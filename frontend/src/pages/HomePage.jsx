import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiGet } from "../api/client.js";
import CategoryTiles from "../components/CategoryTiles.jsx";
import FilterPanel from "../components/FilterPanel.jsx";
import HeroBanner from "../components/HeroBanner.jsx";
import Pagination from "../components/Pagination.jsx";
import ProductCard from "../components/ProductCard.jsx";
import { EmptyState, ErrorState } from "../components/StateViews.jsx";

const PAGE_SIZE = 12;

function SkeletonCard() {
  return (
    <div className="product-card skeleton-card" aria-hidden="true">
      <div className="skeleton skeleton-media" />
      <div className="skeleton-body">
        <div className="skeleton skeleton-line short" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line medium" />
      </div>
    </div>
  );
}

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filterKey = searchParams.toString();

  const filters = {
    search: searchParams.get("search") || "",
    category: searchParams.get("category") || "",
    min_price: searchParams.get("min_price") || "",
    max_price: searchParams.get("max_price") || "",
    min_rating: searchParams.get("min_rating") || "",
    sort: searchParams.get("sort") || "newest",
  };

  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [loadMoreError, setLoadMoreError] = useState("");
  const [categories, setCategories] = useState([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const filterKeyRef = useRef(filterKey);
  filterKeyRef.current = filterKey;

  const buildQuery = useCallback(
    (pageNumber) => {
      const params = new URLSearchParams();
      if (filters.search) params.set("search", filters.search);
      if (filters.category) params.set("category", filters.category);
      if (filters.min_price) params.set("min_price", filters.min_price);
      if (filters.max_price) params.set("max_price", filters.max_price);
      if (filters.min_rating) params.set("min_rating", filters.min_rating);
      if (filters.sort && filters.sort !== "newest") params.set("sort", filters.sort);
      params.set("page", String(pageNumber));
      params.set("limit", String(PAGE_SIZE));
      return params.toString();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey]
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setLoadMoreError("");
    apiGet(`/products?${buildQuery(1)}`, { signal: controller.signal })
      .then((data) => {
        setProducts(data.items);
        setTotal(data.total);
        setPage(data.page);
        setHasMore(data.has_more);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message || "Failed to load products.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filterKey, retryKey, buildQuery]);

  useEffect(() => {
    const controller = new AbortController();
    apiGet("/products/categories", { signal: controller.signal })
      .then((data) => setCategories(data))
      .catch(() => {
        // Category tiles are supplementary; the catalog still works without them.
      });
    return () => controller.abort();
  }, [retryKey]);

  const updateFilters = useCallback(
    (updates) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          Object.entries(updates).forEach(([key, value]) => {
            if (value === null || value === undefined || value === "") next.delete(key);
            else next.set(key, String(value));
          });
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const resetFilters = useCallback(() => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams();
        const search = previous.get("search");
        if (search) next.set("search", search);
        return next;
      },
      { replace: true }
    );
  }, [setSearchParams]);

  function handleCategorySelect(name) {
    updateFilters({ category: name });
    if (name) {
      document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    const requestKey = filterKeyRef.current;
    setLoadingMore(true);
    setLoadMoreError("");
    try {
      const data = await apiGet(`/products?${buildQuery(page + 1)}`);
      if (filterKeyRef.current !== requestKey) return;
      setProducts((current) => [...current, ...data.items]);
      setPage(data.page);
      setHasMore(data.has_more);
      setTotal(data.total);
    } catch (err) {
      if (filterKeyRef.current === requestKey) {
        setLoadMoreError(err.message || "Unable to load more products.");
      }
    } finally {
      setLoadingMore(false);
    }
  }

  const activeFilterChips = [];
  if (filters.category) activeFilterChips.push({ key: "category", label: `Category: ${filters.category}` });
  if (filters.min_price || filters.max_price) {
    const min = filters.min_price ? `$${filters.min_price}` : "Any";
    const max = filters.max_price ? `$${filters.max_price}` : "Any";
    activeFilterChips.push({ key: "price", label: `Price: ${min} – ${max}` });
  }
  if (filters.min_rating) activeFilterChips.push({ key: "min_rating", label: `Rating: ${filters.min_rating}+` });
  if (filters.sort !== "newest") activeFilterChips.push({ key: "sort", label: `Sort: ${filters.sort.replace("_", " ")}` });

  function removeFilterChip(key) {
    if (key === "price") updateFilters({ min_price: null, max_price: null });
    else updateFilters({ [key]: null });
  }

  return (
    <div className="home">
      <div className="container">
        <HeroBanner />

        <CategoryTiles
          categories={categories}
          activeCategory={filters.category}
          onSelect={handleCategorySelect}
        />

        <section id="catalog" className="section catalog-section" aria-busy={loading}>
          <div className="catalog-head">
            <div>
              <h2 className="catalog-title">
                {filters.search ? `Results for “${filters.search}”` : "Trending Parts"}
              </h2>
              <p className="catalog-sub">
                {loading ? "Loading products..." : `${total} product${total === 1 ? "" : "s"} found`}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm filter-toggle"
              onClick={() => setFiltersOpen(true)}
            >
              Filters{activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ""}
            </button>
          </div>

          {activeFilterChips.length > 0 && (
            <div className="active-filters" aria-label="Active filters">
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className="filter-chip"
                  onClick={() => removeFilterChip(chip.key)}
                  aria-label={`Remove ${chip.label} filter`}
                >
                  {chip.label} <span aria-hidden="true">✕</span>
                </button>
              ))}
              <button type="button" className="text-btn" onClick={resetFilters}>
                Clear all
              </button>
            </div>
          )}

          <div className="catalog-layout">
            <FilterPanel
              categories={categories}
              values={filters}
              onUpdate={updateFilters}
              onReset={resetFilters}
              open={filtersOpen}
              onClose={() => setFiltersOpen(false)}
            />

            <div className="catalog-results">
              {loading ? (
                <div className="product-grid">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <SkeletonCard key={index} />
                  ))}
                </div>
              ) : error ? (
                <ErrorState
                  title="Couldn't load products"
                  message={error}
                  onRetry={() => setRetryKey((key) => key + 1)}
                />
              ) : products.length === 0 ? (
                <EmptyState
                  title="No products found"
                  message="Try a different search, or loosen your filters."
                  actionLabel="Reset filters"
                  onAction={resetFilters}
                />
              ) : (
                <>
                  <div className="product-grid">
                    {products.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                  {loadMoreError && (
                    <p className="form-error load-more-error" role="alert">
                      {loadMoreError}
                    </p>
                  )}
                  <Pagination hasMore={hasMore} loading={loadingMore} onLoadMore={loadMore} />
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
