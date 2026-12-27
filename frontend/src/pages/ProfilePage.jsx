import { useState } from "react";
import { apiPatch } from "../api/client.js";
import ImageUploadField from "../components/ImageUploadField.jsx";
import ProductImage from "../components/ProductImage.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { initials } from "../utils/format.js";

const ROLE_INFO = {
  customer: {
    label: "Customer",
    description: "Browse every seller's listings, manage your cart and edit your profile.",
  },
  seller: {
    label: "Seller",
    description: "Manage your listings, shop photo and sales history from the Seller dashboard.",
  },
  admin: {
    label: "Admin",
    description: "Manage user roles, bans, reports and products from the Admin dashboard.",
  },
};

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const info = ROLE_INFO[user.role] || ROLE_INFO.customer;

  const [form, setForm] = useState({
    full_name: user.full_name || "",
    email: user.email || "",
    shop_name: user.shop_name || "",
    shop_bio: user.shop_bio || "",
  });
  const [avatarUrl, setAvatarUrl] = useState(user.avatar_url || null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [photoSaving, setPhotoSaving] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setMessage("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const fullName = form.full_name.trim();
    if (fullName.length < 2) return setError("Full name must be at least 2 characters.");
    if (!form.email.trim()) return setError("Email is required.");

    const payload = { full_name: fullName, email: form.email.trim() };
    if (user.role === "seller") {
      if (!form.shop_name.trim()) return setError("Shop name is required for sellers.");
      payload.shop_name = form.shop_name.trim();
      payload.shop_bio = form.shop_bio.trim();
    }

    setSaving(true);
    try {
      const updated = await apiPatch("/users/me", payload);
      updateUser(updated);
      setForm({
        full_name: updated.full_name || "",
        email: updated.email || "",
        shop_name: updated.shop_name || "",
        shop_bio: updated.shop_bio || "",
      });
      setMessage("Profile updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to update profile.");
    } finally {
      setSaving(false);
    }
  }

  async function saveAvatar(nextUrl) {
    setAvatarUrl(nextUrl);
    setPhotoError("");
    setPhotoMessage("");
    setPhotoSaving(true);
    try {
      const updated = await apiPatch("/users/me", { avatar_url: nextUrl });
      updateUser(updated);
      setAvatarUrl(updated.avatar_url || null);
      setPhotoMessage(nextUrl ? "Profile photo updated." : "Profile photo removed.");
    } catch (err) {
      setAvatarUrl(user.avatar_url || null);
      setPhotoError(err.message || "Unable to save profile photo.");
    } finally {
      setPhotoSaving(false);
    }
  }

  return (
    <div className="page-shell">
      <div className="container">
        <div className="page-heading">
          <h1>Your profile</h1>
          <p>View your account details, update your photo and keep your profile information current.</p>
        </div>

        <div className="profile-layout">
          <aside className="panel profile-summary">
            <div className="profile-avatar profile-avatar-photo">
              <ProductImage
                src={avatarUrl}
                alt=""
                loading="eager"
                fallback={initials(user.full_name)}
              />
            </div>
            <h2>{user.full_name}</h2>
            <p className="profile-email">{user.email}</p>
            <span className={`role-badge role-${user.role}`}>{info.label}</span>
            <p className="profile-role-note">{info.description}</p>
            {user.role === "seller" && user.shop_name && (
              <div className="profile-shop">
                <span>Shop</span>
                <strong>{user.shop_name}</strong>
              </div>
            )}
            <p className="profile-meta">
              Role changes are managed by an administrator and cannot be edited here.
            </p>
            <div className="profile-photo-editor">
              <ImageUploadField
                endpoint="/uploads/profile"
                value={avatarUrl}
                onChange={saveAvatar}
                label={user.role === "seller" ? "Shop / profile photo" : "Profile photo"}
                hint="Shown in the navigation bar and on your account profile."
                fallback={initials(user.full_name)}
              />
              {photoSaving && <span className="profile-meta">Saving photo...</span>}
              {photoError && (
                <p className="form-error" role="alert">
                  {photoError}
                </p>
              )}
              {photoMessage && (
                <p className="form-success" role="status">
                  {photoMessage}
                </p>
              )}
            </div>
          </aside>

          <form className="panel profile-form" onSubmit={handleSubmit} noValidate>
            <h2>Edit profile</h2>
            <div className="field">
              <label htmlFor="profile-name">Full name</label>
              <input
                id="profile-name"
                value={form.full_name}
                onChange={(event) => update("full_name", event.target.value)}
                maxLength={120}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="profile-email">Email</label>
              <input
                id="profile-email"
                type="email"
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
                required
              />
            </div>

            {user.role === "seller" && (
              <>
                <div className="field">
                  <label htmlFor="profile-shop-name">Shop name</label>
                  <input
                    id="profile-shop-name"
                    value={form.shop_name}
                    onChange={(event) => update("shop_name", event.target.value)}
                    maxLength={120}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="profile-shop-bio">Shop description</label>
                  <textarea
                    id="profile-shop-bio"
                    rows={3}
                    maxLength={2000}
                    value={form.shop_bio}
                    onChange={(event) => update("shop_bio", event.target.value)}
                    placeholder="Tell customers what your shop offers"
                  />
                </div>
              </>
            )}

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="form-success" role="status">
                {message}
              </p>
            )}

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Save profile"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
