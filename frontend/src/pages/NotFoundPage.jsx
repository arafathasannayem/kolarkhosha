import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { roleHome } from "../utils/format.js";

export default function NotFoundPage() {
  const { user } = useAuth();
  const home = roleHome(user?.role);
  const label = user?.role === "admin" ? "Admin dashboard" : user?.role === "seller" ? "Seller dashboard" : "Back to shop";
  return (
    <div className="page-shell">
      <div className="container">
        <div className="state-view">
          <span className="state-code">404</span>
          <h2>Page not found</h2>
          <p>The page you are looking for doesn&apos;t exist.</p>
          <Link to={home} className="btn btn-primary btn-sm">
            {label}
          </Link>
        </div>
      </div>
    </div>
  );
}
