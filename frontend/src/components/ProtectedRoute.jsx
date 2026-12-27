import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { roleHome } from "../utils/format.js";
import { LoadingState } from "./StateViews.jsx";

export default function ProtectedRoute({
  roles,
  allowGuests = false,
  redirectToRole = false,
  children,
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="page-shell">
        <div className="container">
          <LoadingState label="Checking your session..." />
        </div>
      </div>
    );
  }

  if (!user) {
    if (allowGuests) return children;
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles && !roles.includes(user.role)) {
    if (redirectToRole) {
      return <Navigate to={roleHome(user.role)} replace />;
    }
    const target = roleHome(user.role);
    const label =
      user.role === "admin"
        ? "Go to admin dashboard"
        : user.role === "seller"
          ? "Go to seller dashboard"
          : "Back to shop";
    return (
      <div className="page-shell">
        <div className="container">
          <div className="state-view state-error" role="alert">
            <span className="state-icon">🔒</span>
            <h2>Access denied</h2>
            <p>Your role ({user.role}) does not have access to this page.</p>
            <Link to={target} className="btn btn-primary btn-sm">
              {label}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
