import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api.js";

const emptyMenuItem = {
  name: "",
  description: "",
  category: "start",
  price: "",
  dietaryTags: [],
  isAvailable: true,
};
const dietaryOptions = ["V", "VG", "GF", "N"];
const orderStatuses = ["pending", "accepted", "ready", "completed", "cancelled"];
const reservationStatuses = ["pending", "confirmed", "cancelled"];

// Staff console: coordinates login/session state and calls the protected /api/admin endpoints.
export function AdminDashboard() {
  // The token is kept in memory only; user and list state is cleared on sign-out or authorization failure.
  const [credentials, setCredentials] = useState({ username: "", password: "" });
  const [token, setToken] = useState("");
  const [identity, setIdentity] = useState(null);
  const [section, setSection] = useState("menu");
  const [menuItems, setMenuItems] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [orders, setOrders] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [accountForm, setAccountForm] = useState({
    username: "",
    password: "",
    role: "Staff",
  });
  const [editingId, setEditingId] = useState(null);
  const [menuFormOpen, setMenuFormOpen] = useState(false);
  const [menuForm, setMenuForm] = useState(emptyMenuItem);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Adds the bearer token to staff requests and returns the UI to sign-in if the API rejects it.
  const authorizedRequest = useCallback(
    async (path, options = {}) => {
      try {
        return await apiRequest(path, {
          ...options,
          headers: {
            ...options.headers,
            Authorization: `Bearer ${token}`,
          },
        });
      } catch (requestError) {
        if (requestError.status === 401) {
          setToken("");
          setIdentity(null);
          setNotice("Your staff session is no longer valid. Sign in again.");
        }
        throw requestError;
      }
    },
    [token],
  );

  // Load only the data permitted by the signed-in role; API authorization remains the security boundary.
  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const [menu, reservationsResult, ordersResult, accountsResult] =
        await Promise.all([
        identity?.role === "Admin"
          ? authorizedRequest("/api/admin/menu")
          : Promise.resolve([]),
        authorizedRequest("/api/admin/reservations"),
        authorizedRequest("/api/admin/orders"),
        identity?.role === "Admin"
          ? authorizedRequest("/api/admin/accounts")
          : Promise.resolve([]),
      ]);
      setMenuItems(menu);
      setReservations(reservationsResult);
      setOrders(ordersResult);
      setAccounts(accountsResult);
    } catch (requestError) {
      setError(requestError.message || "The staff dashboard could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [authorizedRequest, identity?.role, token]);

  useEffect(() => {
    if (token) loadDashboard();
  }, [loadDashboard, token]);

  // Exchange credentials for the API-issued JWT and use its role to choose the first visible tool.
  async function signIn(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/api/admin/auth/token", {
        method: "POST",
        body: JSON.stringify(credentials),
      });
      setToken(result.accessToken);
      setIdentity({
        id: result.accountId,
        username: result.username,
        role: result.role,
        expiresAtUtc: result.expiresAtUtc,
      });
      setSection(result.role === "Admin" ? "menu" : "reservations");
      setCredentials((current) => ({ ...current, password: "" }));
    } catch (requestError) {
      setError(requestError.message || "Sign-in failed.");
    }
  }

  // Mirror the JWT expiry locally so the UI clears the session when the server token expires.
  useEffect(() => {
    if (!identity?.expiresAtUtc) return undefined;
    const timeout = window.setTimeout(
      () => {
        setToken("");
        setIdentity(null);
        setNotice("Your staff session expired. Sign in again.");
      },
      Math.max(0, Date.parse(identity.expiresAtUtc) - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [identity]);

  // Share one form for creating or editing menu items managed by AdminMenuController.
  function beginMenuEdit(item = null) {
    setEditingId(item?.id || null);
    setMenuFormOpen(true);
    setMenuForm(
      item
        ? {
            name: item.name,
            description: item.description,
            category: item.category,
            price: String(item.price),
            dietaryTags: item.dietaryTags || [],
            isAvailable: item.isAvailable,
          }
        : emptyMenuItem,
    );
    setError("");
    setNotice("");
  }

  // Persist menu changes and refresh the dashboard from the API response.
  async function saveMenuItem(event) {
    event.preventDefault();
    const { price, ...fields } = menuForm;
    try {
      await authorizedRequest(
        editingId ? `/api/admin/menu/${editingId}` : "/api/admin/menu",
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify({ ...fields, price: Number(price) }),
        },
      );
      setEditingId(null);
      setMenuFormOpen(false);
      setMenuForm(emptyMenuItem);
      setNotice(editingId ? "Menu item updated." : "Menu item added.");
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.message || "The menu item could not be saved.");
    }
  }

  // Reused by reservation and order rows to PATCH their API status endpoints.
  async function updateStatus(path, status, successMessage) {
    try {
      await authorizedRequest(path, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice(successMessage);
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.message || "The status could not be updated.");
    }
  }

  // Soft-remove a menu item through the admin API so historical order snapshots remain intact.
  async function removeMenuItem(item) {
    try {
      await authorizedRequest(`/api/admin/menu/${item.id}`, { method: "DELETE" });
      setNotice(`${item.name} is no longer available.`);
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.message || "The menu item could not be removed.");
    }
  }

  // Create individual staff/admin accounts; passwords are sent only to the account API over HTTPS in deployment.
  async function createAccount(event) {
    event.preventDefault();
    try {
      await authorizedRequest("/api/admin/accounts", {
        method: "POST",
        body: JSON.stringify(accountForm),
      });
      setAccountForm({ username: "", password: "", role: "Staff" });
      setNotice("Staff account created.");
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.message || "The staff account could not be created.");
    }
  }

  // Update role or active state through the admin account endpoint.
  async function updateAccount(account, changes) {
    try {
      await authorizedRequest(`/api/admin/accounts/${account.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          role: changes.role ?? account.role,
          isActive: changes.isActive ?? account.isActive,
        }),
      });
      setNotice(`${account.username}'s account was updated.`);
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.message || "The staff account could not be updated.");
    }
  }

  // Drop the in-memory token and all staff data when the user signs out.
  function signOut() {
    setToken("");
    setIdentity(null);
    setMenuItems([]);
    setReservations([]);
    setOrders([]);
    setAccounts([]);
    setEditingId(null);
    setMenuFormOpen(false);
    setNotice("");
    setError("");
  }

  return (
    <section className="sec admin" id="admin">
      <div className="wrap">
        <h2>Staff</h2>
        {/* Anonymous view: credentials are submitted to AdminAuthController for token issuance. */}
        {!token ? (
          <>
            {notice && <p className="admin-message" role="status">{notice}</p>}
            <form className="admin-login" onSubmit={signIn}>
              <p className="admin-intro">
                Individual staff accounts are protected with role-based access.
              </p>
              <label>
                Username
                <input
                  autoComplete="username"
                  required
                  value={credentials.username}
                  onChange={(event) =>
                    setCredentials((current) => ({
                      ...current,
                      username: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={credentials.password}
                  onChange={(event) =>
                    setCredentials((current) => ({
                      ...current,
                      password: event.target.value,
                    }))
                  }
                />
              </label>
              <button type="submit">Sign in</button>
              {error && <p className="admin-message" role="alert">{error}</p>}
            </form>
          </>
        ) : (
          <>
            {/* Authenticated view: administrators get menu/account tools; staff get service operations only. */}
            <div className="admin-toolbar">
              <div className="admin-tabs" role="group" aria-label="Staff tools">
                {(identity?.role === "Admin"
                  ? ["menu", "reservations", "orders", "accounts"]
                  : ["reservations", "orders"]
                ).map((name) => (
                  <button
                    type="button"
                    key={name}
                    aria-pressed={section === name}
                    onClick={() => {
                      setSection(name);
                      setError("");
                      setNotice("");
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <button className="admin-signout" type="button" onClick={signOut}>
                Sign out
              </button>
            </div>
            {error && <p className="admin-message" role="alert">{error}</p>}
            {notice && <p className="admin-message" role="status">{notice}</p>}
            {loading ? (
              <p role="status">Loading staff data…</p>
            ) : (
              <>
                {/* Menu editor calls the admin menu API; prices are later re-read by the public order API. */}
                {section === "menu" && (
                  identity?.role === "Admin" &&
                  <div className="admin-panel">
                    <div className="admin-heading">
                      <h3>Menu management</h3>
                      <button type="button" onClick={() => beginMenuEdit()}>
                        Add dish
                      </button>
                    </div>
                    {menuFormOpen && (
                      <form className="admin-menu-form" onSubmit={saveMenuItem}>
                        <label>
                          Name
                          <input
                            required
                            maxLength={120}
                            value={menuForm.name}
                            onChange={(event) =>
                              setMenuForm((current) => ({
                                ...current,
                                name: event.target.value,
                              }))
                            }
                          />
                        </label>
                        <label>
                          Description
                          <input
                            required
                            maxLength={500}
                            value={menuForm.description}
                            onChange={(event) =>
                              setMenuForm((current) => ({
                                ...current,
                                description: event.target.value,
                              }))
                            }
                          />
                        </label>
                        <label>
                          Category
                          <select
                            value={menuForm.category}
                            onChange={(event) =>
                              setMenuForm((current) => ({
                                ...current,
                                category: event.target.value,
                              }))
                            }
                          >
                            <option value="start">To start</option>
                            <option value="fire">From the fire</option>
                            <option value="end">To finish</option>
                          </select>
                        </label>
                        <label>
                          Price
                          <input
                            type="number"
                            min="0.01"
                            max="9999.99"
                            step="0.01"
                            required
                            value={menuForm.price}
                            onChange={(event) =>
                              setMenuForm((current) => ({
                                ...current,
                                price: event.target.value,
                              }))
                            }
                          />
                        </label>
                        <fieldset className="admin-tags">
                          <legend>Dietary tags</legend>
                          {dietaryOptions.map((tag) => (
                            <label key={tag}>
                              <input
                                type="checkbox"
                                checked={menuForm.dietaryTags.includes(tag)}
                                onChange={(event) =>
                                  setMenuForm((current) => ({
                                    ...current,
                                    dietaryTags: event.target.checked
                                      ? [...current.dietaryTags, tag]
                                      : current.dietaryTags.filter(
                                          (value) => value !== tag,
                                        ),
                                  }))
                                }
                              />
                              {tag}
                            </label>
                          ))}
                        </fieldset>
                        <div className="admin-form-actions">
                          <button type="submit">
                            {editingId ? "Save changes" : "Create dish"}
                          </button>
                          <button
                            className="admin-secondary"
                            type="button"
                            onClick={() => {
                              setMenuFormOpen(false);
                              setEditingId(null);
                              setMenuForm(emptyMenuItem);
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                    <div className="admin-list">
                      {menuItems.map((item) => (
                        <article className="admin-row" key={item.id}>
                          <div>
                            <h4>{item.name}</h4>
                            <p>
                              {item.category} · ${Number(item.price).toFixed(2)}
                              {item.isAvailable ? "" : " · unavailable"}
                            </p>
                          </div>
                          <div className="admin-actions">
                            <button
                              className="admin-secondary"
                              type="button"
                              onClick={() => beginMenuEdit(item)}
                            >
                              Edit
                            </button>
                            {item.isAvailable && (
                              <button
                                className="admin-secondary"
                                type="button"
                                onClick={() => removeMenuItem(item)}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
                {/* Account controls are admin-only; passwords are write-only and never returned in account lists. */}
                {section === "accounts" && identity?.role === "Admin" && (
                  <div className="admin-panel">
                    <div className="admin-heading"><h3>Staff accounts</h3></div>
                    <form className="admin-account-form" onSubmit={createAccount}>
                      <label>
                        Username
                        <input
                          required
                          minLength={3}
                          maxLength={32}
                          pattern="[A-Za-z0-9][A-Za-z0-9._-]{1,30}[A-Za-z0-9]"
                          title="Use 3–32 letters, numbers, dots, underscores, or hyphens; start and end with a letter or number."
                          value={accountForm.username}
                          onChange={(event) =>
                            setAccountForm((current) => ({
                              ...current,
                              username: event.target.value,
                            }))
                          }
                        />
                      </label>
                      <label>
                        Temporary password
                        <input
                          required
                          minLength={12}
                          maxLength={128}
                          pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9])[!-~]{12,128}"
                          title="Use 12–128 printable characters, including lowercase, uppercase, a number, and a special character."
                          type="password"
                          value={accountForm.password}
                          onChange={(event) =>
                            setAccountForm((current) => ({
                              ...current,
                              password: event.target.value,
                            }))
                          }
                        />
                      </label>
                      <label>
                        Role
                        <select
                          value={accountForm.role}
                          onChange={(event) =>
                            setAccountForm((current) => ({
                              ...current,
                              role: event.target.value,
                            }))
                          }
                        >
                          <option value="Staff">Staff</option>
                          <option value="Admin">Admin</option>
                        </select>
                      </label>
                      <button type="submit">Create account</button>
                    </form>
                    <div className="admin-list">
                      {accounts.map((account) => (
                        <article className="admin-row" key={account.id}>
                          <div>
                            <h4>{account.username}</h4>
                            <p>{account.role} · {account.isActive ? "Active" : "Disabled"}</p>
                          </div>
                          <div className="admin-actions">
                            <select
                              aria-label={`Role for ${account.username}`}
                              value={account.role}
                              onChange={(event) =>
                                updateAccount(account, { role: event.target.value })
                              }
                            >
                              <option value="Staff">Staff</option>
                              <option value="Admin">Admin</option>
                            </select>
                            <button
                              className="admin-secondary"
                              type="button"
                              disabled={account.id === identity?.id}
                              onClick={() =>
                                updateAccount(account, {
                                  isActive: !account.isActive,
                                })
                              }
                            >
                              {account.isActive ? "Disable" : "Enable"}
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
                {/* Reservation and order queues come from protected staff APIs and PATCH status changes. */}
                {section === "reservations" && (
                  <div className="admin-panel">
                    <div className="admin-heading"><h3>Reservations</h3></div>
                    <div className="admin-list">
                      {reservations.length === 0 ? (
                        <p>No reservations found.</p>
                      ) : reservations.map((reservation) => (
                        <article className="admin-row" key={reservation.id}>
                          <div>
                            <h4>{reservation.name} · {reservation.guests} guests</h4>
                            <p>
                              {reservation.date} at {reservation.time} ·{" "}
                              <a href={`mailto:${reservation.email}`}>{reservation.email}</a>
                              {" · "}{reservation.status}
                            </p>
                          </div>
                          <select
                            aria-label={`Status for reservation by ${reservation.name}`}
                            value={reservation.status}
                            onChange={(event) =>
                              updateStatus(
                                `/api/admin/reservations/${reservation.id}/status`,
                                event.target.value,
                                "Reservation status updated.",
                              )
                            }
                          >
                            {reservationStatuses.map((status) => (
                              <option key={status} value={status}>{status}</option>
                            ))}
                          </select>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
                {section === "orders" && (
                  <div className="admin-panel">
                    <div className="admin-heading"><h3>Pickup orders</h3></div>
                    <div className="admin-list">
                      {orders.length === 0 ? (
                        <p>No pickup orders found.</p>
                      ) : orders.map((order) => (
                        <article className="admin-row" key={order.id}>
                          <div>
                            <h4>{order.customerName} · ${Number(order.total).toFixed(2)}</h4>
                            <p>
                              Pickup {order.pickupTime} ·{" "}
                              {order.items.map((item) =>
                                `${item.quantity} × ${item.name}`,
                              ).join(", ")}
                            </p>
                          </div>
                          <select
                            aria-label={`Status for order by ${order.customerName}`}
                            value={order.status}
                            onChange={(event) =>
                              updateStatus(
                                `/api/admin/orders/${order.id}/status`,
                                event.target.value,
                                "Order status updated.",
                              )
                            }
                          >
                            {orderStatuses.map((status) => (
                              <option key={status} value={status}>{status}</option>
                            ))}
                          </select>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}
        {!token && error && <p className="admin-message" role="alert">{error}</p>}
      </div>
    </section>
  );
}
