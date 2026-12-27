import { useEffect } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import CartPage from "./pages/CartPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import ProductDetailPage from "./pages/ProductDetailPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import ReportSellerPage from "./pages/ReportSellerPage.jsx";
import SellerDashboardPage from "./pages/SellerDashboardPage.jsx";
import { roleHome } from "./utils/format.js";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Footer() {
  const { user } = useAuth();
  const role = user?.role;
  const links = [];
  if (!user || role === "customer") {
    links.push({ to: "/", label: "Shop" });
    links.push({ to: "/cart", label: "Cart" });
  }
  if (role === "customer" || role === "seller") {
    links.push({ to: "/report", label: "Report seller" });
  }
  if (role === "seller") links.push({ to: "/seller", label: "Seller dashboard" });
  if (role === "admin") links.push({ to: "/admin", label: "Admin dashboard" });
  if (user) links.push({ to: "/profile", label: "Profile" });

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <Link to={roleHome(role)} className="footer-brand">
          <span className="logo-mark">K</span>
          <span>Kolarkhosha</span>
        </Link>
        <p className="footer-note">
          Computer parts marketplace — MVP demo. Customer browsing and cart, seller listing
          dashboards, and admin moderation.
        </p>
        <div className="footer-links">
          {links.map((link) => (
            <Link key={link.to} to={link.to}>
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <div className="app-shell">
      <ScrollToTop />
      <Navbar />
      <main className="app-main">
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute roles={["customer"]} allowGuests redirectToRole>
                <HomePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/products/:id"
            element={
              <ProtectedRoute roles={["customer"]} allowGuests redirectToRole>
                <ProductDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cart"
            element={
              <ProtectedRoute roles={["customer"]} allowGuests redirectToRole>
                <CartPage />
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/report"
            element={
              <ProtectedRoute roles={["customer", "seller"]}>
                <ReportSellerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/seller"
            element={
              <ProtectedRoute roles={["seller"]}>
                <SellerDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={["admin"]}>
                <AdminPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
