import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { initials, roleHome } from "../utils/format.js";
import ProductImage from "./ProductImage.jsx";

const navClass = ({ isActive }) => `nav-link${isActive ? " active" : ""}`;

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <line x1="16.5" y1="16.5" x2="21" y2="21" />
    </svg>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const isCustomerOrGuest = !user || user.role === "customer";
  const isCustomer = user?.role === "customer";

  useEffect(() => {
    setMenuOpen(false);
    if (location.pathname === "/") {
      const params = new URLSearchParams(location.search);
      setSearch(params.get("search") || "");
    }
  }, [location.pathname, location.search]);

  function submitSearch(event) {
    event.preventDefault();
    if (!isCustomerOrGuest) return;
    const term = search.trim();
    setMenuOpen(false);
    navigate(term ? `/?search=${encodeURIComponent(term)}` : "/");
  }

  async function handleLogout() {
    await logout();
    setMenuOpen(false);
    navigate("/");
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to={roleHome(user?.role)} className="brand" aria-label="Kolarkhosha home">
          <span className="logo-mark">K</span>
          <span className="brand-name">Kolarkhosha</span>
        </Link>

        {isCustomerOrGuest && (
          <form className="search-form" onSubmit={submitSearch} role="search">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search CPUs, GPUs, storage..."
              aria-label="Search products"
            />
            <button type="submit" aria-label="Search">
              <SearchIcon />
            </button>
          </form>
        )}

        <button
          type="button"
          className="menu-toggle"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          ☰
        </button>

        <nav className={`nav-links${menuOpen ? " open" : ""}`} aria-label="Main navigation">
          {isCustomerOrGuest && (
            <NavLink to="/" end className={navClass}>
              Shop
            </NavLink>
          )}
          {user?.role === "seller" && (
            <NavLink to="/seller" className={navClass}>
              Seller dashboard
            </NavLink>
          )}
          {user?.role === "admin" && (
            <NavLink to="/admin" className={navClass}>
              Admin dashboard
            </NavLink>
          )}
          {(isCustomer || user?.role === "seller") && (
            <NavLink to="/report" className={navClass}>
              Report seller
            </NavLink>
          )}
          {isCustomerOrGuest && (
            <NavLink to="/cart" className={({ isActive }) => `nav-link cart-link${isActive ? " active" : ""}`}>
              Cart
              {count > 0 && <span className="cart-badge">{count}</span>}
            </NavLink>
          )}

          {user ? (
            <>
              <NavLink to="/profile" className={navClass}>
                <span className="avatar avatar-sm">
                  {user.avatar_url ? (
                    <ProductImage src={user.avatar_url} alt="" fallback={initials(user.full_name)} />
                  ) : (
                    initials(user.full_name)
                  )}
                </span>
                <span className="nav-user-name">{user.full_name.split(" ")[0]}</span>
              </NavLink>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={navClass}>
                Log in
              </NavLink>
              <NavLink to="/register" className="btn btn-light btn-sm">
                Register
              </NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
