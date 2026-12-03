import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Clock3, MapPin, Package, Phone, Search, ShoppingBasket, Sprout } from "lucide-react"
import { formatExpiry, formatKES, formatRelativeTime, isStale } from "../data"
import { fetchCropAlerts } from "../api"
import { EmptyState, Freshness, Notice, PageHeading, StatusPill } from "../components/shared"

function CropWarnings({ onBrowseCropProtection }) {
  const [alerts, setAlerts] = useState([])
  const [ward, setWard] = useState("")
  const [filterWard, setFilterWard] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let ignore = false
    setLoading(true)
    setError("")
    fetchCropAlerts(filterWard)
      .then((items) => {
        if (!ignore) setAlerts(items)
      })
      .catch((requestError) => {
        if (!ignore) setError(requestError.message)
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [filterWard])

  function submitWardFilter(event) {
    event.preventDefault()
    setFilterWard(ward.trim())
  }

  return (
    <section className="content-card crop-warning-card" aria-labelledby="crop-warning-title">
      <div className="crop-warning-heading">
        <div>
          <p className="eyebrow">Community crop watch</p>
          <h2 id="crop-warning-title">Recent crop warnings</h2>
          <p className="muted-copy">Signals from farmer reports submitted in the last 7 days.</p>
        </div>
        <span className="crop-warning-mark" aria-hidden="true"><Sprout size={20} /></span>
      </div>
      <form className="crop-warning-filter" onSubmit={submitWardFilter}>
        <label htmlFor="crop-warning-ward">Filter signals by ward</label>
        <div>
          <input
            id="crop-warning-ward"
            value={ward}
            onChange={(event) => setWard(event.target.value)}
            maxLength={100}
            placeholder="Enter your ward (optional)"
          />
          <button className="button button-secondary button-small" type="submit">Show signals</button>
          {filterWard && (
            <button
              className="text-button"
              type="button"
              onClick={() => {
                setWard("")
                setFilterWard("")
              }}
            >
              Clear
            </button>
          )}
        </div>
      </form>
      {loading && <p className="muted-copy" role="status">Loading community signals…</p>}
      {error && <Notice tone="warning">Shamba Alert signals are unavailable right now. {error}</Notice>}
      {!loading && !error && alerts.length === 0 && (
        <p className="crop-warning-empty">
          No warning signals meet the report threshold{filterWard ? " for " + filterWard : ""} right now.
        </p>
      )}
      {!loading && !error && alerts.length > 0 && (
        <div className="crop-warning-list">
          {alerts.map((alert) => (
            <article className="crop-warning-item" key={alert.crop + "-" + alert.ward}>
              <div className="crop-warning-item-heading">
                <strong>{alert.crop} reports</strong>
                <span><MapPin size={13} aria-hidden="true" />{alert.ward}</span>
              </div>
              <p>{alert.count} farmer reports in 7 days · latest {new Date(alert.lastReportedAt).toLocaleDateString("en-KE", { day: "numeric", month: "short" })}</p>
              {alert.possibleCause && (
                <p className="crop-warning-cause">Possible issue described across these reports: {alert.possibleCause}</p>
              )}
              <button className="text-button" type="button" onClick={onBrowseCropProtection}>
                Browse crop-protection listings <ArrowRight size={15} aria-hidden="true" />
              </button>
            </article>
          ))}
        </div>
      )}
      <Notice tone="warning">
        These are community signals, not confirmed diagnoses or pesticide recommendations. Confirm the crop problem and suitable product with an agricultural adviser or agrovet.
      </Notice>
    </section>
  )
}

export function FindInputsScreen({ data, search, setSearch, filters, setFilters, onOpenShop }) {
  const listings = useMemo(() => {
    const query = search.trim().toLowerCase()
    return data.inventory.filter((listing) => {
      const product = data.products.find((item) => item.id === listing.productId)
      const shop = data.shops.find((item) => item.id === listing.shopId)
      if (!product || !shop) return false
      const matchesSearch = !query || `${product.name} ${product.category} ${shop.name} ${shop.locality}`.toLowerCase().includes(query)
      const matchesCounty = !filters.county || shop.county === filters.county
      const matchesCategory = !filters.category || product.category === filters.category
      const matchesAvailability = filters.availability !== "available" || listing.quantity > 0
      return matchesSearch && matchesCounty && matchesCategory && matchesAvailability
    }).sort((a, b) => Number(b.quantity > 0) - Number(a.quantity > 0) || a.price - b.price)
  }, [data, filters, search])

  function browseCropProtection() {
    setSearch("")
    setFilters((current) => ({ ...current, category: "Crop protection" }))
    document.getElementById("nearby-listings")?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <>
      <section className="farmer-hero">
        <div className="hero-copy">
          <p className="eyebrow eyebrow-light"><Sprout size={14} aria-hidden="true" /> A little closer to your next harvest</p>
          <h1>Farm inputs,<br />closer to home.</h1>
          <p>Check what nearby agrovets have listed before you make the trip.</p>
          <div className="hero-meta"><span><MapPin size={14} aria-hidden="true" /> Kiambu, Nakuru & Kirinyaga</span><span>Sample listings</span></div>
        </div>
        <div className="hero-stamp" aria-hidden="true">
          <span className="stamp-sun" />
          <span className="stamp-leaf">m</span>
          <span className="stamp-caption">GROW<br />WITH CARE</span>
        </div>
      </section>

      <CropWarnings onBrowseCropProtection={browseCropProtection} />

      <section className="search-panel" aria-label="Search farm inputs">
        <label className="search-field" htmlFor="input-search">
          <Search size={19} aria-hidden="true" />
          <input id="input-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Try “maize seed” or “fertilizer”" />
          <span className="search-shortcut" aria-hidden="true">Search</span>
        </label>
        <div className="filter-row">
          <label className="filter-select-label">County
            <select aria-label="Filter by county" value={filters.county} onChange={(event) => setFilters({ ...filters, county: event.target.value })}>
              <option value="">All counties</option>
              {[...new Set(data.shops.map((shop) => shop.county))].sort().map((county) => <option key={county}>{county}</option>)}
            </select>
          </label>
          <label className="filter-select-label">Category
            <select aria-label="Filter by product category" value={filters.category} onChange={(event) => setFilters({ ...filters, category: event.target.value })}>
              <option value="">All categories</option>
              {[...new Set(data.products.map((product) => product.category))].map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label className="filter-select-label">Availability
            <select aria-label="Filter by availability" value={filters.availability} onChange={(event) => setFilters({ ...filters, availability: event.target.value })}>
              <option value="available">Available only</option>
              <option value="all">Show all listings</option>
            </select>
          </label>
        </div>
      </section>

      <section className="results-section" id="nearby-listings">
        <div className="section-heading-row">
          <div><p className="eyebrow">A good place to start</p><h2>Nearby listings <span className="result-count">{listings.length}</span></h2></div>
          <span className="result-helper">Prices in Kenyan shillings</span>
        </div>
        {listings.length ? (
          <div className="listing-grid">
            {listings.map((listing) => {
              const product = data.products.find((item) => item.id === listing.productId)
              const shop = data.shops.find((item) => item.id === listing.shopId)
              return (
                <article className="listing-card" key={listing.id}>
                  <div className="listing-card-top">
                    <div className={`product-icon product-${product.category.toLowerCase().replaceAll(" ", "-")}`}><Package size={20} aria-hidden="true" /></div>
                    <span className={`availability ${listing.quantity > 0 ? "available" : "unavailable"}`}><span />{listing.quantity > 0 ? "Listed available" : "Out of stock"}</span>
                  </div>
                  <p className="listing-category">{product.category} <span>·</span> {product.packSize}</p>
                  <h3>{product.name}</h3>
                  <div className="listing-price">KSh {formatKES(listing.price)} <span>/ {product.packSize.toLowerCase()}</span></div>
                  <div className="listing-shop"><StoreIcon /><div><strong>{shop.name}</strong><span><MapPin size={12} aria-hidden="true" />{shop.locality}, {shop.county}</span></div></div>
                  <div className="listing-card-footer">
                    <div><strong>{listing.quantity}</strong> {listing.quantity === 1 ? "unit" : "units"} listed <span className="footer-separator">·</span> {isStale(listing.updatedAt) ? "Check listing" : formatRelativeTime(listing.updatedAt)}</div>
                    <button className="text-button" type="button" onClick={() => onOpenShop(listing.id)}>View shop <ArrowRight size={15} aria-hidden="true" /></button>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <EmptyState title="No listings match that search" description="Try a different product name or widen your county and category filters." action={<button className="button button-secondary button-small" type="button" onClick={() => { setSearch(""); setFilters({ county: "", category: "", availability: "available" }) }}>Clear filters</button>} />
        )}
        <Notice tone="warning">Stock and prices are sample data. Please call the shop to confirm before travelling.</Notice>
      </section>
    </>
  )
}

function StoreIcon() {
  return <span className="shop-icon"><ShoppingBasket size={17} aria-hidden="true" /></span>
}

export function ShopDetailScreen({ shop, data, onBack, onReserve, onReport }) {
  const [reserveId, setReserveId] = useState("")
  const [quantity, setQuantity] = useState("1")
  const [formError, setFormError] = useState("")
  const stock = data.inventory.filter((item) => item.shopId === shop.id)
  const reserving = data.inventory.find((item) => item.id === reserveId)
  const reservingProduct = reserving && data.products.find((product) => product.id === reserving.productId)

  function submitReservation(event) {
    event.preventDefault()
    const amount = Number(quantity)
    if (!Number.isInteger(amount) || amount < 1) {
      setFormError("Enter a whole number greater than zero.")
      return
    }
    if (!reserving || amount > reserving.quantity) {
      setFormError("That quantity is above the listed amount. Call the shop to check.")
      return
    }
    onReserve(reserving.id, amount)
  }

  return (
    <>
      <button className="back-link" type="button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> Back to listings</button>
      <section className="shop-detail-hero">
        <div className="shop-detail-mark"><ShoppingBasket size={27} aria-hidden="true" /></div>
        <div><p className="eyebrow">Sample agrovet listing</p><h1>{shop.name}</h1><p className="shop-location"><MapPin size={15} aria-hidden="true" />{shop.locality}, {shop.county}</p></div>
        {shop.verified && <span className="shop-verified">Demo verified</span>}
      </section>
      <div className="shop-detail-grid">
        <section className="content-card shop-stock-card">
          <div className="card-heading"><div><p className="eyebrow">What they have listed</p><h2>Shop stock</h2></div><span className="small-count">{stock.length} items</span></div>
          <div className="stock-list">
            {stock.map((item) => {
              const product = data.products.find((entry) => entry.id === item.productId)
              return (
                <article className="stock-row" key={item.id}>
                  <div className="stock-copy"><strong>{product.name}</strong><span>{product.packSize} <b>·</b> {item.quantity} listed</span><Freshness updatedAt={item.updatedAt} /></div>
                  <div className="stock-action"><strong>KSh {formatKES(item.price)}</strong><button className="button button-primary button-small" type="button" disabled={item.quantity < 1} onClick={() => { setReserveId(item.id); setFormError("") }}>{item.quantity > 0 ? "Reserve" : "Unavailable"}</button></div>
                </article>
              )
            })}
          </div>
          {reserving && reservingProduct && (
            <form className="reservation-form" onSubmit={submitReservation}>
              <div className="reservation-form-heading"><div><p className="eyebrow">Pickup request</p><h3>Reserve {reservingProduct.name}</h3></div><button className="icon-button" type="button" aria-label="Close reservation form" onClick={() => setReserveId("")}>×</button></div>
              <p className="muted-copy">This sends a demo request only. The shop should confirm before you travel.</p>
              <label htmlFor="reservation-quantity">Quantity <span className="field-hint">Max {reserving.quantity} listed</span></label>
              <div className="quantity-control"><button type="button" aria-label="Decrease quantity" onClick={() => setQuantity(String(Math.max(1, Number(quantity) - 1)))}>−</button><input id="reservation-quantity" type="number" min="1" max={reserving.quantity} step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required /><button type="button" aria-label="Increase quantity" onClick={() => setQuantity(String(Math.min(reserving.quantity, Number(quantity || 0) + 1)))}>+</button></div>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              <button className="button button-primary button-wide" type="submit">Request pickup reservation <ArrowRight size={16} aria-hidden="true" /></button>
            </form>
          )}
        </section>
        <aside className="content-card shop-info-card">
          <p className="eyebrow">Before you go</p><h2>Shop details</h2>
          <div className="detail-line"><Clock3 size={17} aria-hidden="true" /><div><span>Opening hours</span><strong>{shop.hours}</strong></div></div>
          <div className="detail-line"><Phone size={17} aria-hidden="true" /><div><span>Call to confirm</span><a href={`tel:${shop.phone.replaceAll(" ", "")}`}>{shop.phone}</a></div></div>
          <div className="detail-line"><MapPin size={17} aria-hidden="true" /><div><span>Directions</span><strong>{shop.directions}</strong></div></div>
          <button className="button button-secondary button-wide report-button" type="button" onClick={() => onReport({ shopId: shop.id })}>Report a stock or price issue</button>
          <p className="tiny-note">The listed stock may have changed since the last update.</p>
        </aside>
      </div>
    </>
  )
}

export function ReservationConfirmation({ reservation, data, onFindMore, onViewReservations }) {
  const shop = data.shops.find((item) => item.id === reservation.shopId)
  const product = data.products.find((item) => item.id === reservation.productId)
  return (
    <section className="confirmation-wrap">
      <div className="confirmation-card">
        <div className="confirmation-check"><CheckCircle2 size={34} aria-hidden="true" /></div>
        <p className="eyebrow">Demo request recorded</p>
        <h1>Your pickup request<br />is on its way.</h1>
        <p className="confirmation-subtitle">This prototype doesn&apos;t contact the shop. Please call to confirm before setting off.</p>
        <div className="reservation-code"><span>Reservation code</span><strong>{reservation.code}</strong><StatusPill status={reservation.status} /></div>
        <div className="confirmation-details">
          <div><span>Pick up</span><strong>{reservation.quantity} × {product.name}</strong><small>{product.packSize}</small></div>
          <div><span>At</span><strong>{shop.name}</strong><small>{shop.locality}, {shop.county}</small></div>
          <div><span>Call first</span><a href={`tel:${shop.phone.replaceAll(" ", "")}`}>{shop.phone}</a><small>{shop.hours}</small></div>
          <div><span>Hold until</span><strong>{formatExpiry(reservation.expiresAt)}</strong><small>Demo expiry time</small></div>
        </div>
        <div className="pickup-tip"><Clock3 size={17} aria-hidden="true" /><p><strong>Pickup tip</strong><br />Tell the shop your reservation code and ask them to confirm stock and price.</p></div>
        <div className="confirmation-actions"><button className="button button-primary" type="button" onClick={onViewReservations}>View my reservations</button><button className="button button-secondary" type="button" onClick={onFindMore}>Find more inputs</button></div>
      </div>
    </section>
  )
}

export function FarmerReservationsScreen({ data, onReport }) {
  const farmerReservations = data.reservations.filter((item) => item.farmerName === "Wanjiku Kamau").sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  return (
    <>
      <PageHeading eyebrow="Your pickup plans" title="My reservations" description="Keep an eye on your requests and check in with the shop before you travel." />
      {farmerReservations.length ? <div className="reservation-cards">
        {farmerReservations.map((reservation) => {
          const shop = data.shops.find((item) => item.id === reservation.shopId)
          const product = data.products.find((item) => item.id === reservation.productId)
          return <article className="content-card farmer-reservation-card" key={reservation.id}>
            <div className="reservation-card-top"><span className="reservation-code-small">{reservation.code}</span><StatusPill status={reservation.status} /></div>
            <h2>{product.name}</h2><p className="muted-copy">{reservation.quantity} × {product.packSize}</p>
            <div className="reservation-meta-grid"><div><MapPin size={15} aria-hidden="true" /><span>{shop.name}<small>{shop.locality}, {shop.county}</small></span></div><div><CalendarDays size={15} aria-hidden="true" /><span>Requested {formatRelativeTime(reservation.createdAt)}<small>Hold until {formatExpiry(reservation.expiresAt)}</small></span></div></div>
            <div className="reservation-card-actions"><a className="button button-secondary button-small" href={`tel:${shop.phone.replaceAll(" ", "")}`}><Phone size={15} aria-hidden="true" /> Call shop</a><button className="text-button" type="button" onClick={() => onReport({ shopId: shop.id, inventoryId: reservation.inventoryId, reservationId: reservation.id })}>Report an issue</button></div>
          </article>
        })}
      </div> : <EmptyState title="No reservations yet" description="When you request a pickup, you&apos;ll see it here." />}
      <Notice>Reservation requests are simulated in this demo and do not reach a real shop.</Notice>
    </>
  )
}

export function FarmerProfileScreen() {
  return <>
    <PageHeading eyebrow="Your MALI demo profile" title="Karibu, Wanjiku" description="A sample farmer profile for trying the prototype. No account is created." />
    <div className="profile-grid">
      <section className="content-card profile-card"><div className="profile-avatar">WK</div><div><h2>Wanjiku Kamau</h2><p>Farmer · Ruiru, Kiambu</p><span className="profile-number"><Phone size={14} aria-hidden="true" /> +254 711 000 321 <small>Fictional contact</small></span></div></section>
      <section className="content-card profile-preferences"><p className="eyebrow">What you can do</p><h2>Make every trip count</h2><p>Search local listings, check when they were last updated, and request a pickup so a shop can confirm before you set off.</p><div className="profile-tip"><Sprout size={18} aria-hidden="true" /><span>Always ask the shop to confirm current price, availability and product details.</span></div></section>
    </div>
  </>
}
