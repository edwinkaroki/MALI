import { useState } from "react"
import { AlertCircle, ArrowRight, Check, Package, Plus, ShieldCheck, Store, Users } from "lucide-react"
import { formatRelativeTime } from "../data"
import { EmptyState, Notice, PageHeading, StatCard, StatusPill } from "../components/shared"

export function AdminOverviewScreen({ data, onNavigate }) {
  const activeReservations = data.reservations.filter((item) => ["Requested", "Confirmed"].includes(item.status)).length
  const openIssues = data.issues.filter((item) => item.status === "Open").length
  return <>
    <PageHeading eyebrow="MALI demo administration" title="A quick view of the network" description="Review sample shops, product listings and farmer-reported issues." />
    <div className="stats-grid admin-stats-grid">
      <StatCard label="Shops" value={data.shops.length} detail={`${data.shops.filter((shop) => shop.verified).length} marked verified`} icon={Store} tone="green" />
      <StatCard label="Product listings" value={data.inventory.length} detail={`${data.products.length} sample products`} icon={Package} tone="sand" />
      <StatCard label="Active reservations" value={activeReservations} detail="Requested or confirmed" icon={Users} tone="blue" />
      <StatCard label="Open issues" value={openIssues} detail="Need a follow-up" icon={AlertCircle} tone="rose" />
    </div>
    <div className="dashboard-columns admin-overview-columns"><section className="content-card admin-recent-card"><div className="card-heading"><div><p className="eyebrow">Latest activity</p><h2>Reported issues</h2></div><button className="text-button" type="button" onClick={() => onNavigate("reservations")}>Review all <ArrowRight size={15} aria-hidden="true" /></button></div>
      {data.issues.length ? <div className="compact-list">{data.issues.slice(0, 3).map((issue) => { const shop = data.shops.find((item) => item.id === issue.shopId); return <div className="compact-row" key={issue.id}><span className="issue-icon"><AlertCircle size={16} aria-hidden="true" /></span><div className="compact-main"><strong>{issue.type}</strong><span>{shop?.name ?? "Unknown shop"} · {issue.details}</span></div><div className="compact-end"><StatusPill status={issue.status} /><small>{formatRelativeTime(issue.createdAt)}</small></div></div> })}</div> : <EmptyState title="No issues reported" description="Farmer reports will appear here." />}
    </section><aside className="content-card admin-note-card"><div className="admin-note-mark"><ShieldCheck size={24} aria-hidden="true" /></div><p className="eyebrow">Demo controls</p><h2>Keep the sample network tidy.</h2><p>Shop verification and reports here are for prototype testing only. They do not represent a real review or certification.</p><button className="text-button" type="button" onClick={() => onNavigate("shops")}>Review shops <ArrowRight size={15} aria-hidden="true" /></button></aside></div>
    <Notice>This admin view uses sample data. Shop verification is not a real certification.</Notice>
  </>
}

export function AdminShopsScreen({ data, onVerify }) {
  return <>
    <PageHeading eyebrow="Sample shop network" title="Shops" description="Review shop profile details and demo verification status." />
    <section className="shop-admin-grid">{data.shops.map((shop) => <article className="content-card shop-admin-card" key={shop.id}><div className="shop-admin-head"><span className="shop-icon-large"><Store size={20} aria-hidden="true" /></span><StatusPill status={shop.verified ? "Verified" : "Unverified"} /></div><p className="eyebrow">{shop.county} County</p><h2>{shop.name}</h2><p className="shop-location"><span>{shop.locality}</span></p><div className="shop-admin-detail"><span>Contact</span><a href={`tel:${shop.phone.replaceAll(" ", "")}`}>{shop.phone}</a></div><div className="shop-admin-detail"><span>Hours</span><strong>{shop.hours}</strong></div><div className="shop-admin-detail"><span>Listed products</span><strong>{data.inventory.filter((item) => item.shopId === shop.id).length}</strong></div><button className={`button ${shop.verified ? "button-secondary" : "button-primary"} button-wide`} type="button" onClick={() => onVerify(shop.id, !shop.verified)}>{shop.verified ? "Mark unverified" : "Mark verified"}</button></article>)}</section>
    <Notice tone="warning">“Verified” is a demo label only. MALI has not checked or certified these fictional shops.</Notice>
  </>
}

export function AdminProductsScreen({ data, onAddProduct }) {
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: "", category: "Seeds", packSize: "", description: "" })
  const [formError, setFormError] = useState("")
  function submit(event) {
    event.preventDefault()
    if (!form.name.trim() || !form.packSize.trim()) {
      setFormError("Add a product name and pack size.")
      return
    }
    onAddProduct({ ...form, id: `product-${Date.now()}`, name: form.name.trim(), packSize: form.packSize.trim(), description: form.description.trim() })
    setForm({ name: "", category: "Seeds", packSize: "", description: "" })
    setFormError("")
    setShowForm(false)
  }
  return <>
    <PageHeading eyebrow="Shared sample catalogue" title="Products" description="The product names and pack sizes here are examples for the prototype." action={<button className="button button-primary" type="button" onClick={() => setShowForm(true)}><Plus size={16} aria-hidden="true" /> Add product</button>} />
    <div className="catalog-grid">{data.products.map((product, index) => { const listings = data.inventory.filter((item) => item.productId === product.id); return <article className="content-card catalog-card" key={product.id}><div className="catalog-card-top"><span className={`product-icon product-tone-${index % 4}`}><Package size={20} aria-hidden="true" /></span><span className="catalog-category">{product.category}</span></div><h2>{product.name}</h2><p>{product.description || "Sample catalogue entry."}</p><div className="catalog-card-footer"><span>{product.packSize}</span><strong>{listings.length} listings</strong></div></article> })}</div>
    {!data.products.length && <EmptyState title="No catalog products" description="Add a product to start the sample catalog." />}
    {showForm && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false) }}><section className="form-modal" role="dialog" aria-modal="true" aria-labelledby="product-form-title"><div className="modal-heading"><div><p className="eyebrow">Sample catalog</p><h2 id="product-form-title">Add a product</h2></div><button className="icon-button" type="button" aria-label="Close form" onClick={() => setShowForm(false)}>×</button></div><form className="stacked-form" onSubmit={submit}><div><label htmlFor="catalog-name">Product name</label><input id="catalog-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></div><div className="form-two-col"><div><label htmlFor="catalog-category">Category</label><select id="catalog-category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}><option>Seeds</option><option>Fertilizer</option><option>Crop protection</option><option>Tools</option></select></div><div><label htmlFor="catalog-size">Pack size</label><input id="catalog-size" placeholder="e.g. 1 kg pack" value={form.packSize} onChange={(event) => setForm({ ...form, packSize: event.target.value })} required /></div></div><div><label htmlFor="catalog-description">Short description</label><textarea id="catalog-description" rows="2" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></div>{formError && <p className="form-error" role="alert">{formError}</p>}<div className="modal-actions"><button className="button button-secondary" type="button" onClick={() => setShowForm(false)}>Cancel</button><button className="button button-primary" type="submit">Add to catalog</button></div></form></section></div>}
  </>
}

export function AdminReservationsScreen({ data, onUpdateIssue }) {
  const [statusFilter, setStatusFilter] = useState("all")
  const [issueFilter, setIssueFilter] = useState("all")
  const reservations = data.reservations.filter((item) => statusFilter === "all" || item.status.toLowerCase() === statusFilter).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  const issues = data.issues.filter((item) => issueFilter === "all" || item.status.toLowerCase() === issueFilter).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  return <>
    <PageHeading eyebrow="Network activity" title="Reservations & issues" description="A read-through of demo pickup requests and farmer reports." />
    <section className="content-card admin-table-card"><div className="card-heading"><div><p className="eyebrow">Pickup activity</p><h2>Reservations <span className="result-count">{reservations.length}</span></h2></div><label className="inline-filter">Status<select aria-label="Filter reservations by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="requested">Requested</option><option value="confirmed">Confirmed</option><option value="collected">Collected</option><option value="cancelled">Cancelled</option><option value="unavailable">Unavailable</option><option value="expired">Expired</option></select></label></div>
      <div className="table-scroll"><table><thead><tr><th>Code</th><th>Farmer</th><th>Shop</th><th>Product</th><th>Created</th><th>Status</th></tr></thead><tbody>{reservations.map((reservation) => { const shop = data.shops.find((item) => item.id === reservation.shopId); const product = data.products.find((item) => item.id === reservation.productId); return <tr key={reservation.id}><td><strong>{reservation.code}</strong></td><td>{reservation.farmerName}<small>{reservation.farmerPhone}</small></td><td>{shop?.name}<small>{shop?.locality}</small></td><td>{reservation.quantity} × {product?.name}</td><td>{formatRelativeTime(reservation.createdAt)}</td><td><StatusPill status={reservation.status} /></td></tr> })}</tbody></table></div>
      {!reservations.length && <EmptyState title="No reservations for this filter" description="Try a different status." />}
    </section>
    <section className="content-card issues-table-card"><div className="card-heading"><div><p className="eyebrow">Farmer feedback</p><h2>Issue reports <span className="result-count">{issues.length}</span></h2></div><label className="inline-filter">Status<select aria-label="Filter issues by status" value={issueFilter} onChange={(event) => setIssueFilter(event.target.value)}><option value="all">All issues</option><option value="open">Open</option><option value="resolved">Resolved</option></select></label></div>
      {issues.length ? <div className="table-scroll"><table><thead><tr><th>Issue</th><th>Shop</th><th>Reported</th><th>Status</th><th>Action</th></tr></thead><tbody>{issues.map((issue) => { const shop = data.shops.find((item) => item.id === issue.shopId); return <tr key={issue.id}><td><strong>{issue.type}</strong><small>{issue.details}</small></td><td>{shop?.name ?? "Unknown shop"}<small>{shop ? `${shop.locality}, ${shop.county}` : ""}</small></td><td>{formatRelativeTime(issue.createdAt)}</td><td><StatusPill status={issue.status} /></td><td>{issue.status === "Open" ? <button className="button button-secondary button-small" type="button" onClick={() => onUpdateIssue(issue.id, "Resolved")}><Check size={14} aria-hidden="true" /> Mark resolved</button> : "Resolved"}</td></tr> })}</tbody></table></div> : <EmptyState title="No issue reports" description="Reports will appear here when a farmer flags a listing." />}
    </section>
    <Notice>Reservations and issue reports are local demo records only — no real orders or messages are sent.</Notice>
  </>
}
