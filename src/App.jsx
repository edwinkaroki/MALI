import { useEffect, useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import AppShell from "./components/AppShell";
import { Notice } from "./components/shared";
import { fetchDemoData, resetBackendData, saveDemoDataToBackend } from "./api";
import {
  AdminOverviewScreen,
  AdminProductsScreen,
  AdminReservationsScreen,
  AdminShopsScreen,
} from "./screens/AdminScreens";
import CropReportScreen from "./screens/CropReportScreen";
import {
  AgrovetOverviewScreen,
  AgrovetReservationsScreen,
  InventoryScreen,
  ShopProfileScreen,
} from "./screens/AgrovetScreens";
import {
  FarmerProfileScreen,
  FarmerReservationsScreen,
  FindInputsScreen,
  ReservationConfirmation,
  ShopDetailScreen,
} from "./screens/FarmerScreens";

const defaultTab = { farmer: "find", agrovet: "overview", admin: "overview" };

function IssueDialog({ target, onClose, onSubmit }) {
  const [type, setType] = useState("Stock unavailable");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");

  function submit(event) {
    event.preventDefault();
    if (details.trim().length < 5) {
      setError("Add a few details so the shop knows what to check.");
      return;
    }
    onSubmit({ type, details: details.trim(), ...target });
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <section
        className="form-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="issue-form-title"
      >
        <div className="modal-heading">
          <div>
            <p className="eyebrow">Help improve this listing</p>
            <h2 id="issue-form-title">Report an issue</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Close report form"
            onClick={onClose}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>
        <form className="stacked-form" onSubmit={submit}>
          <label htmlFor="issue-type">What went wrong?</label>
          <select
            id="issue-type"
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            <option>Stock unavailable</option>
            <option>Price mismatch</option>
            <option>Shop details need updating</option>
          </select>
          <label htmlFor="issue-details">Details</label>
          <textarea
            id="issue-details"
            rows="4"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            placeholder="Share what you found when checking the listing."
            required
            minLength="5"
            autoFocus
          />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <p className="tiny-note">
            This report is saved with the local demo data. It is not sent to a
            real shop.
          </p>
          <div className="modal-actions">
            <button
              className="button button-secondary"
              type="button"
              onClick={onClose}
            >
              Cancel
            </button>
            <button className="button button-primary" type="submit">
              Save report
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function App() {
  const [data, setData] = useState(null);
  const [apiError, setApiError] = useState("");
  const [apiAttempt, setApiAttempt] = useState(0);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const [role, setRole] = useState("farmer");
  const [activeTab, setActiveTab] = useState("find");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({
    county: "",
    category: "",
    availability: "available",
  });
  const [selectedShopId, setSelectedShopId] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [issueTarget, setIssueTarget] = useState(null);
  const [toast, setToast] = useState("");
  useEffect(() => {
    let ignore = false;
    fetchDemoData()
      .then((loaded) => {
        if (!ignore) {
          setData(loaded);
          setApiError("");
        }
      })
      .catch((error) => {
        if (!ignore) setApiError(error.message);
      });
    return () => {
      ignore = true;
    };
  }, [apiAttempt]);

  const managedShop =
    data?.shops.find((shop) => shop.id === "shop-kiambu") ?? data?.shops[0];

  useEffect(() => {
    if (!data) return undefined;
    let ignore = false;
    saveDemoDataToBackend(data)
      .then(() => {
        if (!ignore) setApiError("");
      })
      .catch(async (error) => {
        if (ignore) return;
        if (error.status === 409) {
          try {
            const latest = await fetchDemoData();
            if (ignore) return;
            setData(latest);
            setApiError("");
            setToast("Data changed in another session. Latest version loaded; please repeat your change.");
          } catch (refreshError) {
            if (!ignore) setApiError(`Could not load the latest data: ${refreshError.message}`);
          }
          return;
        }
        setApiError(`Could not save changes: ${error.message}`);
      });
    return () => {
      ignore = true;
    };
  }, [data, saveAttempt]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  if (!data) {
    return (
      <main className="main-content">
        <div className="screen-wrap">
          <Notice tone={apiError ? "warning" : "info"}>
            {apiError ? (
              <>
                Could not connect to the local MALI backend ({apiError}). Start
                it with <code>pnpm backend</code>, then try again.{" "}
                <button
                  className="text-button"
                  type="button"
                  onClick={() => {
                    setApiError("");
                    setApiAttempt((attempt) => attempt + 1);
                  }}
                >
                  Try again
                </button>
              </>
            ) : (
              "Connecting to the local MALI backend…"
            )}
          </Notice>
        </div>
      </main>
    );
  }

  function switchRole(nextRole) {
    setRole(nextRole);
    setActiveTab(defaultTab[nextRole]);
    setSelectedShopId("");
    setConfirmation(null);
    setIssueTarget(null);
  }

  function navigate(tab) {
    setActiveTab(tab);
    setSelectedShopId("");
    if (tab !== "confirmation") setConfirmation(null);
  }

  function openShop(inventoryId) {
    const listing = data.inventory.find((item) => item.id === inventoryId);
    if (!listing) return;
    setSelectedShopId(listing.shopId);
    setActiveTab("shop-detail");
    setConfirmation(null);
  }

  function requestReservation(inventoryId, quantity) {
    const listing = data.inventory.find((item) => item.id === inventoryId);
    if (!listing || quantity > listing.quantity || quantity < 1) {
      setToast(
        "That quantity is no longer listed. Please check the shop details.",
      );
      return;
    }
    const createdAt = new Date().toISOString();
    const reservation = {
      id: `reservation-${Date.now()}`,
      code: `ML-${String(Math.floor(1000 + Math.random() * 9000))}`,
      farmerName: "Wanjiku Kamau",
      farmerPhone: "+254 711 000 321",
      shopId: listing.shopId,
      inventoryId: listing.id,
      productId: listing.productId,
      quantity,
      status: "Requested",
      createdAt,
      expiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
    };
    setData((current) => ({
      ...current,
      reservations: [reservation, ...current.reservations],
    }));
    setConfirmation(reservation);
    setActiveTab("confirmation");
    setSelectedShopId("");
  }

  function reportIssue(issue) {
    const shopId = issue.shopId || selectedShopId || managedShop?.id;
    const report = {
      id: `issue-${Date.now()}`,
      status: "Open",
      createdAt: new Date().toISOString(),
      ...issue,
      shopId,
    };
    setData((current) => ({ ...current, issues: [report, ...current.issues] }));
    setIssueTarget(null);
    setToast("Thanks — your report has been saved.");
  }

  function updateReservation(reservationId, status) {
    setData((current) => {
      const reservation = current.reservations.find(
        (item) => item.id === reservationId,
      );
      const reservations = current.reservations.map((item) =>
        item.id === reservationId ? { ...item, status } : item,
      );
      if (status !== "Collected" || !reservation)
        return { ...current, reservations };
      const inventory = current.inventory.map((item) =>
        item.id === reservation.inventoryId
          ? {
              ...item,
              quantity: Math.max(0, item.quantity - reservation.quantity),
              updatedAt: new Date().toISOString(),
            }
          : item,
      );
      return { ...current, reservations, inventory };
    });
    setToast(`Reservation marked ${status.toLowerCase()}.`);
  }

  function saveInventory(listing) {
    setData((current) => ({
      ...current,
      inventory: listing.id
        ? current.inventory.map((item) =>
            item.id === listing.id ? listing : item,
          )
        : [{ ...listing, id: `listing-${Date.now()}` }, ...current.inventory],
    }));
    setToast("Inventory saved to the local backend.");
  }

  function saveShop(shop) {
    setData((current) => ({
      ...current,
      shops: current.shops.map((item) => (item.id === shop.id ? shop : item)),
    }));
    setToast("Shop profile saved to the local backend.");
  }

  async function resetDemo() {
    if (
      !window.confirm(
        "Reset all demo inventory, reservations and reports to the sample data?",
      )
    )
      return;
    try {
      setData(await resetBackendData());
      setApiError("");
    } catch (error) {
      setApiError(`Could not reset demo data: ${error.message}`);
      return;
    }
    setRole("farmer");
    setActiveTab("find");
    setSearch("");
    setFilters({ county: "", category: "", availability: "available" });
    setSelectedShopId("");
    setConfirmation(null);
    setIssueTarget(null);
    setToast("Demo data reset.");
  }

  let screen = null;
  if (role === "farmer") {
    if (activeTab === "shop-detail") {
      const shop = data.shops.find((item) => item.id === selectedShopId);
      screen = shop ? (
        <ShopDetailScreen
          shop={shop}
          data={data}
          onBack={() => navigate("find")}
          onReserve={requestReservation}
          onReport={setIssueTarget}
        />
      ) : (
        <FindInputsScreen
          data={data}
          search={search}
          setSearch={setSearch}
          filters={filters}
          setFilters={setFilters}
          onOpenShop={openShop}
        />
      );
    } else if (activeTab === "confirmation" && confirmation) {
      screen = (
        <ReservationConfirmation
          reservation={confirmation}
          data={data}
          onFindMore={() => navigate("find")}
          onViewReservations={() => navigate("reservations")}
        />
      );
    } else if (activeTab === "reservations") {
      screen = (
        <FarmerReservationsScreen data={data} onReport={setIssueTarget} />
      );
    } else if (activeTab === "report") {
      screen = <CropReportScreen onToast={setToast} />;
    } else if (activeTab === "profile") {
      screen = <FarmerProfileScreen />;
    } else {
      screen = (
        <FindInputsScreen
          data={data}
          search={search}
          setSearch={setSearch}
          filters={filters}
          setFilters={setFilters}
          onOpenShop={openShop}
        />
      );
    }
  } else if (role === "agrovet") {
    if (activeTab === "inventory")
      screen = (
        <InventoryScreen
          data={data}
          shop={managedShop}
          onSave={saveInventory}
        />
      );
    else if (activeTab === "reservations")
      screen = (
        <AgrovetReservationsScreen
          data={data}
          shop={managedShop}
          onAction={updateReservation}
        />
      );
    else if (activeTab === "shop")
      screen = (
        <ShopProfileScreen
          key={managedShop?.id}
          shop={managedShop}
          onSave={saveShop}
        />
      );
    else
      screen = (
        <AgrovetOverviewScreen
          data={data}
          shop={managedShop}
          onNavigate={navigate}
        />
      );
  } else if (role === "admin") {
    if (activeTab === "shops")
      screen = (
        <AdminShopsScreen
          data={data}
          onVerify={(shopId, verified) =>
            setData((current) => ({
              ...current,
              shops: current.shops.map((item) =>
                item.id === shopId ? { ...item, verified } : item,
              ),
            }))
          }
        />
      );
    else if (activeTab === "products")
      screen = (
        <AdminProductsScreen
          data={data}
          onAddProduct={(product) => {
            setData((current) => ({
              ...current,
              products: [...current.products, product],
            }));
            setToast("Product added to sample catalog.");
          }}
        />
      );
    else if (activeTab === "reservations")
      screen = (
        <AdminReservationsScreen
          data={data}
          onUpdateIssue={(issueId, status) =>
            setData((current) => ({
              ...current,
              issues: current.issues.map((item) =>
                item.id === issueId ? { ...item, status } : item,
              ),
            }))
          }
        />
      );
    else screen = <AdminOverviewScreen data={data} onNavigate={navigate} />;
  }

  return (
    <>
      <AppShell
        role={role}
        setRole={switchRole}
        activeTab={activeTab}
        setActiveTab={navigate}
        onReset={resetDemo}
      >
        {apiError && (
          <div className="screen-wrap">
            <Notice tone="warning">
              {apiError}{" "}
              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setApiError("");
                  if (data) setSaveAttempt((attempt) => attempt + 1);
                  else setApiAttempt((attempt) => attempt + 1);
                }}
              >
                Try again
              </button>
            </Notice>
          </div>
        )}
        {managedShop && <div className="screen-wrap">{screen}</div>}
        {!managedShop && (
          <div className="screen-wrap">
            <Notice tone="warning">
              Sample shop data is unavailable. Reset demo data to restore the
              prototype.
            </Notice>
          </div>
        )}
      </AppShell>
      {issueTarget && (
        <IssueDialog
          target={issueTarget}
          onClose={() => setIssueTarget(null)}
          onSubmit={reportIssue}
        />
      )}
      {toast && (
        <div className="toast-message" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          {toast}
        </div>
      )}
    </>
  );
}
