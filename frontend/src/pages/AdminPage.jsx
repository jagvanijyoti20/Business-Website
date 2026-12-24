import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
  CreditCard,
  Tag,
  RotateCcw,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatStatus, ORDER_STATUS_STYLES } from '../utils/format';

export default function AdminPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState('overview');
  const [analytics, setAnalytics] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [returnsList, setReturnsList] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [paymentsData, setPaymentsData] = useState({ payments: [], refunds: [] });
  const [coupons, setCoupons] = useState([]);

  const [showAddProduct, setShowAddProduct] = useState(false);
  const [prodForm, setProdForm] = useState({
    category_id: 1,
    title: '',
    brand: '',
    description: '',
    base_price: '',
    sale_price: '',
    image_url: '',
    size: 'M',
    color: 'Black',
    stock_qty: 20,
    is_featured: true,
    is_trending: false,
  });

  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discount_type: 'percent',
    discount_value: 15,
    min_order_amount: 999,
    max_discount: 500,
  });

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      showToast('Admin access required.', 'error');
      navigate('/');
    }
  }, [authLoading, isAdmin]);

  const loadAll = async () => {
    if (!isAdmin) return;
    if (tab === 'overview') {
      const { data } = await api.get('/admin/analytics');
      setAnalytics(data);
    } else if (tab === 'products') {
      const [p, c] = await Promise.all([api.get('/admin/products'), api.get('/categories')]);
      setProducts(p.data.products || []);
      setCategories(c.data.categories || []);
    } else if (tab === 'orders') {
      const [o, r] = await Promise.all([api.get('/admin/orders'), api.get('/admin/returns')]);
      setOrders(o.data.orders || []);
      setReturnsList(r.data.returns || []);
    } else if (tab === 'customers') {
      const { data } = await api.get('/admin/customers');
      setCustomers(data.customers || []);
    } else if (tab === 'payments') {
      const { data } = await api.get('/admin/payments');
      setPaymentsData(data);
    } else if (tab === 'coupons') {
      const { data } = await api.get('/admin/coupons');
      setCoupons(data.coupons || []);
    }
  };

  useEffect(() => {
    loadAll();
  }, [tab, isAdmin]);

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/products', {
        ...prodForm,
        variants: [{ size: prodForm.size, color: prodForm.color, color_hex: '#0f172a', stock_qty: Number(prodForm.stock_qty) }],
      });
      showToast('Product added!');
      setShowAddProduct(false);
      loadAll();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleUpdateStock = async (variantId, stock_qty) => {
    try {
      await api.patch(`/admin/variants/${variantId}/stock`, { stock_qty: Number(stock_qty) });
      showToast('Stock updated!');
      loadAll();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleOrderStatus = async (orderId, status) => {
    try {
      await api.patch(`/admin/orders/${orderId}/status`, { status });
      showToast('Order status updated & customer notified.');
      loadAll();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleReturnStatus = async (returnId, status) => {
    try {
      await api.patch(`/admin/returns/${returnId}`, { status });
      showToast(`Return marked as ${status}.`);
      loadAll();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/coupons', couponForm);
      showToast('Coupon created!');
      setCouponForm({ code: '', description: '', discount_type: 'percent', discount_value: 15, min_order_amount: 999, max_discount: 500 });
      loadAll();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const navItems = [
    { id: 'overview', label: 'Analytics', icon: LayoutDashboard },
    { id: 'products', label: 'Products & Stock', icon: Package },
    { id: 'orders', label: 'Orders & Returns', icon: ShoppingBag },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'coupons', label: 'Coupons', icon: Tag },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar */}
        <aside className="lg:w-60 shrink-0">
          <div className="bg-navy-900 text-white rounded-3xl p-4 space-y-1">
            <p className="px-3 py-2 text-xs font-bold uppercase tracking-widest text-brand-300">Admin Console</p>
            {navItems.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  tab === id ? 'bg-brand-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" /> {label}
              </button>
            ))}
          </div>
        </aside>

        {/* Main Panel */}
        <div className="flex-1 min-w-0 space-y-6">
          {/* ANALYTICS */}
          {tab === 'overview' && analytics && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Revenue', val: formatINR(analytics.totals.totalRevenue), accent: 'text-emerald-600' },
                  { label: 'Total Orders', val: analytics.totals.totalOrders, accent: 'text-navy-900' },
                  { label: 'Customers', val: analytics.totals.totalCustomers, accent: 'text-indigo-600' },
                  { label: 'Low Stock Alerts', val: analytics.totals.lowStockVariants, accent: 'text-rose-600' },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white rounded-2xl border border-slate-200 p-5">
                    <p className="text-xs font-bold uppercase text-slate-400">{kpi.label}</p>
                    <p className={`text-2xl font-extrabold mt-1 ${kpi.accent}`}>{kpi.val}</p>
                  </div>
                ))}
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                  <h3 className="font-bold text-slate-900 mb-4">Sales Trend (Last 30 Days)</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics.dailySales}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="revenue" stroke="#e11d48" fill="#ffe4e6" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                  <h3 className="font-bold text-slate-900 mb-4">Revenue by Category</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.categorySales}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="revenue" fill="#0f172a" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto">
                <h3 className="font-bold text-slate-900 mb-3">Recent Orders</h3>
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-400 border-b">
                    <tr><th className="py-2">Order</th><th>Customer</th><th>Total</th><th>Method</th><th>Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.recentOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5 font-mono font-bold text-xs">{o.order_number}</td>
                        <td>{o.customer_name}</td>
                        <td className="font-bold">{formatINR(o.total_amount)}</td>
                        <td className="uppercase text-xs">{o.payment_method}</td>
                        <td><span className={`px-2 py-0.5 rounded-full border text-xs font-semibold ${ORDER_STATUS_STYLES[o.order_status]}`}>{formatStatus(o.order_status)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* PRODUCTS & INVENTORY */}
          {tab === 'products' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-extrabold text-navy-900">Products & Inventory ({products.length})</h2>
                <button
                  onClick={() => setShowAddProduct(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-bold"
                >
                  <Plus className="w-4 h-4" /> Add Product
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr><th className="p-3">Product</th><th>Category</th><th>Price</th><th>Stock Variants</th><th></th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="p-3 flex items-center gap-3">
                          <img src={p.primary_image} alt="" className="w-11 h-12 rounded-lg object-cover bg-slate-100" />
                          <div>
                            <p className="font-bold text-slate-900">{p.title}</p>
                            <p className="text-xs text-slate-400">{p.brand}</p>
                          </div>
                        </td>
                        <td>{p.category_name}</td>
                        <td className="font-bold">{formatINR(p.sale_price ?? p.base_price)}</td>
                        <td className="py-2">
                          <div className="flex flex-wrap gap-1.5">
                            {p.variants.map((v) => (
                              <span key={v.id} className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded text-xs">
                                {v.size}/{v.color}:
                                <input
                                  type="number"
                                  defaultValue={v.stock_qty}
                                  onBlur={(e) => Number(e.target.value) !== v.stock_qty && handleUpdateStock(v.id, e.target.value)}
                                  className="w-12 bg-white border border-slate-200 rounded px-1 text-center font-bold"
                                />
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="pr-3">
                          <button
                            onClick={async () => {
                              await api.delete(`/admin/products/${p.id}`);
                              showToast('Product archived.', 'info');
                              loadAll();
                            }}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ORDERS & RETURNS */}
          {tab === 'orders' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto">
                <h3 className="font-bold text-lg text-navy-900 mb-3">All Orders ({orders.length})</h3>
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-400 border-b">
                    <tr><th className="py-2">Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Update Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 font-mono font-bold text-xs">{o.order_number}</td>
                        <td><p className="font-semibold">{o.customer_name}</p><p className="text-xs text-slate-400">{o.customer_email}</p></td>
                        <td className="font-bold">{formatINR(o.total_amount)}</td>
                        <td className="text-xs uppercase">{o.payment_method} • <b>{o.payment_status}</b></td>
                        <td>
                          <select
                            value={o.order_status}
                            onChange={(e) => handleOrderStatus(o.id, e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                          >
                            {['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'].map((st) => (
                              <option key={st} value={st}>{formatStatus(st)}</option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <h3 className="font-bold text-lg text-navy-900 flex items-center gap-2 mb-3">
                  <RotateCcw className="w-5 h-5 text-amber-600" /> Return Requests ({returnsList.length})
                </h3>
                {returnsList.length === 0 ? (
                  <p className="text-sm text-slate-500">No return requests yet.</p>
                ) : (
                  <div className="space-y-3">
                    {returnsList.map((r) => (
                      <div key={r.id} className="border border-slate-200 rounded-xl p-4 flex flex-wrap justify-between items-center gap-3">
                        <div className="text-sm">
                          <p className="font-bold">#{r.order_number} — {r.customer_name}</p>
                          <p className="text-xs text-slate-500">Reason: {r.reason}</p>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => handleReturnStatus(r.id, 'approved')} className="px-3 py-1 rounded-lg bg-sky-600 text-white text-xs font-semibold">Approve</button>
                          <button onClick={() => handleReturnStatus(r.id, 'refunded')} className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold">Refund</button>
                          <button onClick={() => handleReturnStatus(r.id, 'rejected')} className="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold">Reject</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CUSTOMERS */}
          {tab === 'customers' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto">
              <h3 className="font-bold text-lg text-navy-900 mb-3">Customers ({customers.length})</h3>
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-slate-400 border-b">
                  <tr><th className="py-2">Name</th><th>Email</th><th>Role</th><th>Orders</th><th>Spent</th><th>Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 font-semibold">{c.name}</td>
                      <td className="text-xs text-slate-600">{c.email}</td>
                      <td className="uppercase text-xs font-bold">{c.role}</td>
                      <td>{c.order_count}</td>
                      <td className="font-bold">{formatINR(c.total_spent)}</td>
                      <td>
                        <button
                          onClick={async () => {
                            await api.patch(`/admin/customers/${c.id}/toggle`);
                            loadAll();
                          }}
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${c.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}
                        >
                          {c.is_active ? 'Active' : 'Disabled'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* PAYMENTS */}
          {tab === 'payments' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto">
              <h3 className="font-bold text-lg text-navy-900 mb-3">Payments & Refunds Ledger</h3>
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-slate-400 border-b">
                  <tr><th className="py-2">Order</th><th>Customer</th><th>Gateway</th><th>Amount</th><th>Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paymentsData.payments.map((pay) => (
                    <tr key={pay.id}>
                      <td className="py-2.5 font-mono text-xs font-bold">{pay.order_number}</td>
                      <td>{pay.customer_name}</td>
                      <td className="uppercase text-xs">{pay.gateway} ({pay.method_detail || '—'})</td>
                      <td className="font-bold">{formatINR(pay.amount)}</td>
                      <td className="capitalize text-xs font-semibold">{pay.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* COUPONS */}
          {tab === 'coupons' && (
            <div className="grid lg:grid-cols-3 gap-6">
              <form onSubmit={handleCreateCoupon} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
                <h3 className="font-bold text-navy-900">Create Coupon</h3>
                <input required placeholder="CODE (e.g. SAVE25)" value={couponForm.code} onChange={(e) => setCouponForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono uppercase" />
                <input placeholder="Description" value={couponForm.description} onChange={(e) => setCouponForm((f) => ({ ...f, description: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <select value={couponForm.discount_type} onChange={(e) => setCouponForm((f) => ({ ...f, discount_type: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm">
                  <option value="percent">Percent (%)</option>
                  <option value="flat">Flat (₹)</option>
                </select>
                <input type="number" required placeholder="Value" value={couponForm.discount_value} onChange={(e) => setCouponForm((f) => ({ ...f, discount_value: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input type="number" placeholder="Min Order Amount" value={couponForm.min_order_amount} onChange={(e) => setCouponForm((f) => ({ ...f, min_order_amount: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-600 text-white font-bold text-sm">Create Coupon</button>
              </form>

              <div className="lg:col-span-2 space-y-3">
                {coupons.map((cp) => (
                  <div key={cp.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono font-extrabold text-brand-600">{cp.code}</p>
                      <p className="text-xs text-slate-600">{cp.description} • Min {formatINR(cp.min_order_amount)} • Used {cp.used_count}x</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={async () => { await api.patch(`/admin/coupons/${cp.id}/toggle`); loadAll(); }}
                        className={`px-3 py-1 rounded-full text-xs font-bold ${cp.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                      >
                        {cp.is_active ? 'Active' : 'Paused'}
                      </button>
                      <button onClick={async () => { await api.delete(`/admin/coupons/${cp.id}`); loadAll(); }} className="text-slate-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Product Modal */}
      {showAddProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-extrabold text-navy-900">Add New Product</h3>
              <button onClick={() => setShowAddProduct(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreateProduct} className="space-y-3">
              <select value={prodForm.category_id} onChange={(e) => setProdForm((f) => ({ ...f, category_id: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input required placeholder="Product Title" value={prodForm.title} onChange={(e) => setProdForm((f) => ({ ...f, title: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input required placeholder="Brand Name" value={prodForm.brand} onChange={(e) => setProdForm((f) => ({ ...f, brand: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <textarea required rows="2" placeholder="Description" value={prodForm.description} onChange={(e) => setProdForm((f) => ({ ...f, description: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <input required type="number" placeholder="MRP (₹)" value={prodForm.base_price} onChange={(e) => setProdForm((f) => ({ ...f, base_price: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input type="number" placeholder="Sale Price (₹)" value={prodForm.sale_price} onChange={(e) => setProdForm((f) => ({ ...f, sale_price: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <input placeholder="Image URL (https://...)" value={prodForm.image_url} onChange={(e) => setProdForm((f) => ({ ...f, image_url: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <div className="grid grid-cols-3 gap-2">
                <input placeholder="Size" value={prodForm.size} onChange={(e) => setProdForm((f) => ({ ...f, size: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input placeholder="Color" value={prodForm.color} onChange={(e) => setProdForm((f) => ({ ...f, color: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input type="number" placeholder="Stock" value={prodForm.stock_qty} onChange={(e) => setProdForm((f) => ({ ...f, stock_qty: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <button type="submit" className="w-full py-3 rounded-xl bg-brand-600 text-white font-bold">Save Product</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
