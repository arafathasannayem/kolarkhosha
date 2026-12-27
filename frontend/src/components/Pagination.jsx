export default function Pagination({ hasMore, loading, onLoadMore }) {
  if (!hasMore) {
    return <p className="pagination-end">You&apos;ve reached the end of the catalog.</p>;
  }
  return (
    <div className="pagination">
      <button type="button" className="btn btn-secondary" onClick={onLoadMore} disabled={loading}>
        {loading ? "Loading..." : "Show More"}
      </button>
    </div>
  );
}
