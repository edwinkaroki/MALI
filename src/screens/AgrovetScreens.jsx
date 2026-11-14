import { useMemo, useState } from "react"
import { AlertTriangle, ArrowRight, Check, Clock3, Package, Pencil, Plus, Store, TrendingDown } from "lucide-react"
import { formatKES, formatRelativeTime, isStale } from "../data"
import { EmptyState, Freshness, Notice, PageHeading, StatCard, StatusPill } from "../components/shared"

export function AgrovetOverviewScreen({ data, shop, onNavigate }) {
  const inventory = data.inventory.filter((item) => item.shopId === shop.id)
  const reservations = data.reservations.filter((item) => item.shopId === shop.id)
  const activeReservations = reservations.filter((item) => ["Requested", "Confirmed"].includes(item.status)).length
  const lowStock = inventory.filter((item) => item.quantity > 0 && item.quantity <= 7).length
  const fresh = inventory.length ? Math.round((inventory.filter((item) => !isStale(item.updatedAt)).length / inventory.length) * 100) : 0
  const recentReservations = reservations.filter((item) => ["Requested", "Confirmed"].includes(item.status)).slice(0, 3)
  return <>
    <PageHeading eyebrow="Your shop today" title={`Good morning, ${shop.name.split(" ")[0]}`} description={`${shop.locality}, ${shop.county} · Keep listings fresh so farmers can plan their visit.`} action={<button className="button button-primary" type="button" onClick={() => onNavigate("inventory")}><Plus size={16} aria-hidden="true" /> Update inventory</button>} />
    <div className="stats-grid">
      <StatCard label="Active reservations" value={activeReservations} detail="Need your attention" icon={Clock3} tone="green" />
      <StatCard label="Low stock items" value={lowStock} detail="7 packs or fewer" icon={TrendingDown} tone="sand" />
      <StatCard label="Listings up to date" value={`${fresh}%`} detail="Updated in the last 48 hours" icon={Check} tone="blue" />
    </div>
    <div className="dashboard-columns">
      <section className="content-card dashboard-list-card"><div className="card-heading"><div><p className="eyebrow">Pickup requests</p><h2>Recent reservations</h2></div><button className="text-button" type="button" onClick={() => onNavigate("reservations")}>View all <ArrowRight size={15} aria-hidden="true" /></button></div>
        {recentReservations.length ? <div className="compact-list">{recentReservations.map((reservation) => {
          const product = data.products.find((item) => item.id === reservation.productId)
          return <div className="compact-row" key={reservation.id}><span className="compact-avatar">{reservation.farmerName.split(" ").map((part) => part[0]).join("")}</span><div className="compact-main"><strong>{reservation.farmerName}</strong><span>{reservation.quantity} × {product.name}</span></div><div className="compact-end"><StatusPill status={reservation.status} /><small>{formatRelativeTime(reservation.createdAt)}</small></div></div>
        })}</div> : <EmptyState title="No active requests" description="New pickup requests will appear here." />}
      </section>
      <aside className="content-card freshness-card"><div className="freshness-illustration"><Package size={25} aria-hidden="true" /></div><p className="eyebrow">A note on freshness</p><h2>Fresh listings build trust.</h2><p>Farmers use your latest update to decide whether to travel. Check your quantities and prices regularly.</p><button className="text-button" type="button" onClick={() => onNavigate("inventory")}>Review inventory <ArrowRight size={15} aria-hidden="true" /></button></aside>
    </div>
    <Notice>All activity is saved only in this browser as demo data. No real orders are sent.</Notice>
  </>
}

export function InventoryScreen({ data, shop, onSave }) {
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [formError, setFormError] = useState("")
  const [form, setForm] = useState({ productId: "", quantity: "", price: "" })
  const inventory = data.inventory.filter((item) => item.shopId === shop.id)
  const availableProducts = useMemo(() => data.products.filter((product) => !inventory.some((item) => item.productId === product.id)), [data.products, inventory])

  function startAdd() {
    setEditing(null)
    setForm({ productId: availableProducts[0]?.id ?? "", quantity: "", price: "" })
    setFormError("")
    setShowForm(true)
  }

  function startEdit(item) {
    setEditing(item)
    setForm({ productId: item.productId, quantity: String(item.quantity), price: String(item.price) })
    setFormError("")
    setShowForm(true)
  }

  function submit(event) {
    event.preventDefault()
    const quantity = Number(form.quantity)
    const price = Number(form.price)
    if (!form.productId || !Number.isInteger(quantity) || quantity < 0 || !Number.isFinite(price) || price <= 0) {
      setFormError("Choose a product, enter a whole-number quantity, and enter a price above zero.")
      return
    }
    onSave({ id: editing?.id, shopId: shop.id, productId: form.productId, quantity, price, updatedAt: new Date().toISOString() })
    setShowForm(false)
  }

  return <>
    <PageHeading eyebrow="Keep your listings current" title="Inventory" description="Farmers see the quantity and price you list here. Update details whenever they change." action={<button className="button button-primary" type="button" onClick={startAdd} disabled={availableProducts.length === 0}><Plus size={16} aria-hidden="true" /> Add listing</button>} />
    {inventory.some((item) => isStale(item.updatedAt)) && <Notice tone="warning">Some listings have not been updated in more than 48 hours. Review them to help farmers avoid wasted trips.</Notice>}
    <section className="content-card inventory-card"><div className="inventory-table-header"><span>Product</span><span>Quantity</span><span>Price</span><span>Last updated</span><span className="sr-only">Actions</span></div>
      {inventory.map((item) => {
        const product = data.products.find((entry) => entry.id === item.productId)
        return <article className="inventory-row" key={item.id}><div className="inventory-product"><span className="product-icon"><Package size={19} aria-hidden="true" /></span><div><strong>{product.name}</strong><small>{product.packSize} · {product.category}</small></div></div><div className="inventory-quantity"><strong>{item.quantity}</strong><small>{item.quantity < 1 ? "Out of stock" : item.quantity <= 7 ? "Low stock" : "In stock"}</small></div><div className="inventory-price"><strong>KSh {formatKES(item.price)}</strong><small>per {product.packSize.toLowerCase()}</small></div><div className="inventory-updated"><Freshness updatedAt={item.updatedAt} /><small>{formatRelativeTime(item.updatedAt)}</small></div><button className="icon-button edit-inventory" type="button" onClick={() => startEdit(item)} aria-label={`Edit ${product.name}`}><Pencil size={16} aria-hidden="true" /></button></article>
      })}
      {inventory.length === 0 && <EmptyState title="No listings yet" description="Add your first product so nearby farmers can find you." action={<button className="button button-primary button-small" type="button" onClick={startAdd}>Add a listing</button>} />}
    </section>
    <div className="inventory-helper"><Clock3 size={16} aria-hidden="true" /><span>Listings older than 48 hours are marked for review.</span></div>
    {showForm && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false) }}><section className="form-modal" role="dialog" aria-modal="true" aria-labelledby="inventory-form-title"><div className="modal-heading"><div><p className="eyebrow">Inventory listing</p><h2 id="inventory-form-title">{editing ? "Edit listing" : "Add a product"}</h2></div><button className="icon-button" type="button" aria-label="Close form" onClick={() => setShowForm(false)}>×</button></div><form className="stacked-form" onSubmit={submit}>
      <label htmlFor="listing-product">Product</label><select id="listing-product" value={form.productId} onChange={(event) => setForm({ ...form, productId: event.target.value })} required disabled={Boolean(editing) || availableProducts.length === 0}><option value="">Choose a product</option>{(editing ? data.products.filter((item) => item.id === editing.productId) : availableProducts).map((item) => <option key={item.id} value={item.id}>{item.name} · {item.packSize}</option>)}</select>
      <div className="form-two-col"><div><label htmlFor="listing-quantity">Quantity in stock</label><input id="listing-quantity" type="number" min="0" step="1" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} required /></div><div><label htmlFor="listing-price">Price (KSh)</label><input id="listing-price" type="number" min="1" step="1" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} required /></div></div>
      {formError && <p className="form-error" role="alert">{formError}</p>}<div className="modal-actions"><button className="button button-secondary" type="button" onClick={() => setShowForm(false)}>Cancel</button><button className="button button-primary" type="submit">Save listing</button></div>
    </form></section></div>}
  </>
}

export function AgrovetReservationsScreen({ data, shop, onAction }) {
  const reservations = data.reservations.filter((item) => item.shopId === shop.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  const active = reservations.filter((item) => ["Requested", "Confirmed"].includes(item.status))
  const history = reservations.filter((item) => !["Requested", "Confirmed"].includes(item.status))
  return <>
    <PageHeading eyebrow="Keep pickup plans moving" title="Reservations" description="Confirm a request after checking your shelf. Farmers are asked to call before travelling." />
    <section className="content-card reservation-inbox"><div className="card-heading"><div><p className="eyebrow">Needs attention</p><h2>Active requests <span className="result-count">{active.length}</span></h2></div></div>
      {active.length ? <div className="agro-reservation-list">{active.map((reservation) => {
        const product = data.products.find((item) => item.id === reservation.productId)
        return <article className="agro-reservation-row" key={reservation.id}><div className="reservation-person"><span className="compact-avatar">{reservation.farmerName.split(" ").map((part) => part[0]).join("")}</span><div><strong>{reservation.farmerName}</strong><a href={`tel:${reservation.farmerPhone.replaceAll(" ", "")}`}>{reservation.farmerPhone}</a></div></div><div className="reservation-product-cell"><strong>{reservation.quantity} × {product.name}</strong><span>{product.packSize} · {reservation.code}</span></div><div className="reservation-time-cell"><StatusPill status={reservation.status} /><small>{formatRelativeTime(reservation.createdAt)}</small></div><div className="reservation-actions">
          {reservation.status === "Requested" && <button className="button button-primary button-small" type="button" onClick={() => onAction(reservation.id, "Confirmed")}>Confirm</button>}
          {reservation.status === "Confirmed" && <button className="button button-primary button-small" type="button" onClick={() => onAction(reservation.id, "Collected")}>Mark collected</button>}
          <button className="button button-secondary button-small" type="button" onClick={() => onAction(reservation.id, "Unavailable")}>Unavailable</button><button className="text-button text-button-danger" type="button" onClick={() => onAction(reservation.id, "Cancelled")}>Cancel</button>
        </div></article>
      })}</div> : <EmptyState title="You’re all caught up" description="New pickup requests will appear here." />}
    </section>
    {history.length > 0 && <section className="content-card history-card"><div className="card-heading"><div><p className="eyebrow">Past requests</p><h2>Reservation history</h2></div></div><div className="history-list">{history.map((reservation) => { const product = data.products.find((item) => item.id === reservation.productId); return <div className="history-row" key={reservation.id}><span>{reservation.code}</span><strong>{reservation.farmerName} · {reservation.quantity} × {product.name}</strong><StatusPill status={reservation.status} /><small>{formatRelativeTime(reservation.createdAt)}</small></div> })}</div></section>}
    <Notice>Use the farmer’s fictional contact details only inside this sample prototype.</Notice>
  </>
}

export function ShopProfileScreen({ shop, onSave }) {
  const [form, setForm] = useState({ name: shop.name, county: shop.county, locality: shop.locality, hours: shop.hours, phone: shop.phone, directions: shop.directions })
  const [saved, setSaved] = useState(false)
  function submit(event) {
    event.preventDefault()
    if (!Object.values(form).every((value) => String(value).trim())) return
    onSave({ ...shop, ...form })
    setSaved(true)
  }
  return <>
    <PageHeading eyebrow="Help farmers find you" title="Shop profile" description="Your location and opening hours help farmers plan a better visit." />
    <div className="profile-editor-layout"><section className="content-card profile-editor-card"><form className="stacked-form" onSubmit={submit}>
      <div><label htmlFor="shop-name">Shop name</label><input id="shop-name" value={form.name} onChange={(event) => { setForm({ ...form, name: event.target.value }); setSaved(false) }} required /></div>
      <div className="form-two-col"><div><label htmlFor="shop-county">County</label><select id="shop-county" value={form.county} onChange={(event) => { setForm({ ...form, county: event.target.value }); setSaved(false) }}><option>Kiambu</option><option>Nakuru</option><option>Kirinyaga</option></select></div><div><label htmlFor="shop-locality">Locality</label><input id="shop-locality" value={form.locality} onChange={(event) => { setForm({ ...form, locality: event.target.value }); setSaved(false) }} required /></div></div>
      <div><label htmlFor="shop-hours">Opening hours</label><input id="shop-hours" value={form.hours} onChange={(event) => { setForm({ ...form, hours: event.target.value }); setSaved(false) }} required /></div>
      <div><label htmlFor="shop-phone">Contact number <span className="field-hint">Use a number farmers can call</span></label><input id="shop-phone" type="tel" value={form.phone} onChange={(event) => { setForm({ ...form, phone: event.target.value }); setSaved(false) }} required /></div>
      <div><label htmlFor="shop-directions">Short directions</label><textarea id="shop-directions" rows="3" value={form.directions} onChange={(event) => { setForm({ ...form, directions: event.target.value }); setSaved(false) }} required /></div>
      {saved && <p className="success-message" role="status"><Check size={16} aria-hidden="true" /> Profile saved to this browser.</p>}
      <button className="button button-primary" type="submit">Save shop profile</button>
    </form></section><aside className="content-card profile-preview"><div className="profile-preview-icon"><Store size={21} aria-hidden="true" /></div><p className="eyebrow">Farmer preview</p><h2>{form.name || "Your shop name"}</h2><p>{form.locality || "Locality"}, {form.county}</p><div className="preview-rule" /><p className="preview-detail"><Clock3 size={15} aria-hidden="true" />{form.hours || "Opening hours"}</p><p className="preview-detail"><AlertTriangle size={15} aria-hidden="true" />Sample details only</p></aside></div>
  </>
}
