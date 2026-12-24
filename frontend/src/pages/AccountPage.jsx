import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { Package, Heart, MapPin, User, Bell, Download, RotateCcw, XCircle, Trash2, CheckCircle2 } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatStatus, ORDER_STATUS_STYLES, ORDER_STEPS } from '../utils/format';
import ProductCard from '../components/ProductCard';

export default function AccountPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'orders';
  const navigate = useNavigate();

  const { user, isAuthenticated, refreshUser } = useAuth();
  const { wishlistItems } = useCart();
  const { showToast } = useToast();

  const [orders, setOrders] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [profileForm, setProfileForm] = useState({ name: '', phone: '' });
  const [otpTarget, setOtpTarget] = useState('');
  const [otpPurpose, setOtpPurpose] = useState('verify_email');
  const [otpCode, setOtpCode] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [addrForm, setAddrForm] = useState({ full_name: '', phone: '', line1: '', city: '', state: '', pincode: '', label: 'Home' });

  const loadTabData = async () => {
    if (!isAuthenticated) return;
    if (tab === 'orders') {
      const { data } = await api.get('/orders');
      setOrders(data.orders || []);
    } else if (tab === 'addresses') {
      const { data } = await api.get('/addresses');
      setAddresses(data.addresses || []);
    } else if (tab === 'notifications') {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/auth');
      return;
    }
    setProfileForm({ name: user?.name || '', phone: user?.phone || '' });
    loadTabData();
  }, [tab, isAuthenticated, user]);

  const handleDownloadInvoice = async (order) => {
    try {
      const response = await api.get(`/orders/${order.id}/invoice`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `ShopSphere-Invoice-${order.order_number}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleCancelOrder = async (orderId) => {
    const reason = window.prompt('Reason for cancellation (optional):', 'Changed my mind');
    if (reason === null) return;
    try {
      const { data } = await api.post(`/orders/${orderId}/cancel`, { reason });
      showToast(data.message);
      loadTabData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleReturnOrder = async (orderId) => {
    const reason = window.prompt('Please tell us why you want to return this order:');
    if (!reason) return;
    try {
      const { data } = await api.post(`/orders/${orderId}/return`, { reason });
      showToast(data.message);
      loadTabData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      await api.post('/addresses', addrForm);
      setAddrForm({ full_name: '', phone: '', line1: '', city: '', state: '', pincode: '', label: 'Home' });
      showToast('Address added!');
      loadTabData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleDeleteAddress = async (id) => {
    await api.delete(`/addresses/${id}`);
    showToast('Address deleted.', 'info');
    loadTabData();
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.put('/auth/profile', profileForm);
      await refreshUser();
      showToast('Profile updated!');
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleSendOtp = async (purpose, target) => {
    if (!target) return showToast('Add an email or mobile number first.', 'error');
    try {
      const { data } = await api.post('/auth/send-otp', { target, purpose });
      setOtpPurpose(purpose);
      setOtpTarget(target);
      setDevOtp(data.otpInfo?.devOtp || '');
      showToast(`OTP sent to ${target}`);
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/verify-otp', { target: otpTarget, purpose: otpPurpose, otp: otpCode });
      setOtpCode('');
      setDevOtp('');
      await refreshUser();
      showToast('Verified successfully!');
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const tabs = [
    { key: 'orders', label: 'My Orders', icon: Package },
    { key: 'wishlist', label: 'Wishlist', icon: Heart },
    { key: 'addresses', label: 'Addresses', icon: MapPin },
    { key: 'profile', label: 'Profile & Verification', icon: User },
    { key: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">Hello, {user?.name?.split(' ')[0]}</h1>
        <p className="text-sm text-slate-500">{user?.email}</p>
      </div>

      {/* Horizontal Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-4 border-b border-slate-200 mb-6">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setSearchParams({ tab: key })}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold shrink-0 transition-colors ${
              tab === key ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {/* ORDERS TAB */}
      {tab === 'orders' && (
        <div className="space-y-5">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <Package className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="mt-3 font-bold text-slate-800">No orders yet</p>
              <Link to="/products" className="mt-4 inline-block px-5 py-2.5 rounded-full bg-brand-600 text-white text-sm font-semibold">
                Start Shopping
              </Link>
            </div>
          ) : (
            orders.map((o) => {
              const stepIdx = ORDER_STEPS.indexOf(o.order_status);
              return (
                <div key={o.id} className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <p className="text-sm font-extrabold text-navy-900">Order #{o.order_number}</p>
                      <p className="text-xs text-slate-500">
                        Placed {new Date(o.created_at).toLocaleDateString('en-IN')} • {String(o.payment_method).toUpperCase()} ({formatStatus(o.payment_status)})
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className={`px-3 py-1 rounded-full border text-xs font-bold ${ORDER_STATUS_STYLES[o.order_status] || 'bg-slate-100'}`}>
                        {formatStatus(o.order_status)}
                      </span>
                      <span className="text-base font-extrabold text-navy-900">{formatINR(o.total_amount)}</span>
                    </div>
                  </div>

                  {/* Visual Tracking Bar */}
                  {stepIdx >= 0 && (
                    <div className="py-4">
                      <div className="flex items-center justify-between gap-1">
                        {ORDER_STEPS.map((st, idx) => (
                          <div key={st} className="flex-1 text-center">
                            <div className={`h-1.5 rounded-full ${idx <= stepIdx ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                            <p className={`text-[10px] mt-1 font-semibold hidden sm:block ${idx <= stepIdx ? 'text-emerald-700' : 'text-slate-400'}`}>
                              {formatStatus(st)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Items */}
                  <div className="space-y-2.5 mt-2">
                    {o.items?.map((item) => (
                      <div key={item.id} className="flex items-center gap-3">
                        <img src={item.image_snapshot} alt="" className="w-12 h-14 rounded-lg object-cover bg-slate-100" />
                        <div className="flex-1 text-sm">
                          <p className="font-semibold text-slate-900">{item.title_snapshot}</p>
                          <p className="text-xs text-slate-500">{item.size_snapshot} / {item.color_snapshot} × {item.qty}</p>
                        </div>
                        <p className="text-sm font-bold">{formatINR(item.line_total)}</p>
                      </div>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
                    <button
                      onClick={() => handleDownloadInvoice(o)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                    >
                      <Download className="w-3.5 h-3.5" /> Download PDF Invoice
                    </button>
                    {['placed', 'confirmed', 'packed'].includes(o.order_status) && (
                      <button
                        onClick={() => handleCancelOrder(o.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel Order
                      </button>
                    )}
                    {o.order_status === 'delivered' && (
                      <button
                        onClick={() => handleReturnOrder(o.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-200 text-amber-700 text-xs font-semibold hover:bg-amber-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Request Return
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* WISHLIST TAB */}
      {tab === 'wishlist' && (
        wishlistItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <Heart className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="mt-3 font-bold">Your wishlist is empty</p>
            <Link to="/products" className="mt-4 inline-block px-5 py-2.5 rounded-full bg-brand-600 text-white text-sm font-semibold">Explore Products</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {wishlistItems.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )
      )}

      {/* ADDRESSES TAB */}
      {tab === 'addresses' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            {addresses.map((a) => (
              <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex justify-between gap-3">
                <div className="text-sm">
                  <p className="font-bold text-slate-900">{a.full_name} <span className="text-[10px] uppercase bg-slate-100 px-2 py-0.5 rounded ml-1">{a.label}</span></p>
                  <p className="text-slate-600 mt-0.5">{a.line1}, {a.city}, {a.state} - {a.pincode}</p>
                  <p className="text-xs text-slate-500 mt-1">Phone: {a.phone}</p>
                </div>
                <button onClick={() => handleDeleteAddress(a.id)} className="text-slate-400 hover:text-rose-600 p-1 h-fit"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAddress} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
            <h3 className="font-bold text-slate-900">Add New Address</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <input required placeholder="Full Name" value={addrForm.full_name} onChange={(e) => setAddrForm((f) => ({ ...f, full_name: e.target.value }))} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              <input required placeholder="Phone" value={addrForm.phone} onChange={(e) => setAddrForm((f) => ({ ...f, phone: e.target.value }))} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              <input required placeholder="Street Address" value={addrForm.line1} onChange={(e) => setAddrForm((f) => ({ ...f, line1: e.target.value }))} className="sm:col-span-2 px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              <input required placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm((f) => ({ ...f, city: e.target.value }))} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              <input required placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm((f) => ({ ...f, state: e.target.value }))} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              <input required placeholder="Pincode" value={addrForm.pincode} onChange={(e) => setAddrForm((f) => ({ ...f, pincode: e.target.value }))} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              <select value={addrForm.label} onChange={(e) => setAddrForm((f) => ({ ...f, label: e.target.value }))} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
                <option value="Home">Home</option>
                <option value="Work">Work</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-navy-900 text-white text-sm font-semibold">Save Address</button>
          </form>
        </div>
      )}

      {/* PROFILE & OTP TAB */}
      {tab === 'profile' && (
        <div className="grid md:grid-cols-2 gap-6">
          <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="font-bold text-slate-900">Account Details</h3>
            <input required value={profileForm.name} onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))} placeholder="Full Name" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
            <input value={user?.email || ''} disabled className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500" />
            <input value={profileForm.phone} onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))} placeholder="Mobile Number" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-bold">Save Changes</button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="font-bold text-slate-900">Verification Status (OTP)</h3>
            <div className="flex items-center justify-between text-sm p-3 rounded-xl bg-slate-50">
              <span>Email: <b>{user?.email || 'Not added'}</b></span>
              {!user?.email ? (
                <span className="text-xs text-slate-400">Not added</span>
              ) : user?.email_verified ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 font-bold text-xs"><CheckCircle2 className="w-4 h-4" /> Verified</span>
              ) : (
                <button onClick={() => handleSendOtp('verify_email', user?.email)} className="text-xs font-bold text-brand-600 hover:underline">Send OTP</button>
              )}
            </div>
            <div className="flex items-center justify-between text-sm p-3 rounded-xl bg-slate-50">
              <span>Mobile: <b>{user?.phone || 'Not added'}</b></span>
              {user?.phone_verified ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 font-bold text-xs"><CheckCircle2 className="w-4 h-4" /> Verified</span>
              ) : user?.phone ? (
                <button onClick={() => handleSendOtp('verify_phone', user?.phone)} className="text-xs font-bold text-brand-600 hover:underline">Send OTP</button>
              ) : null}
            </div>
            {otpTarget && (
              <form onSubmit={handleVerifyOtp} className="space-y-2.5 pt-2 border-t border-slate-100">
                {devOtp && <p className="text-xs bg-amber-50 border border-amber-200 rounded-lg p-2 text-amber-800">Dev OTP Preview: <b className="font-mono">{devOtp}</b></p>}
                <div className="flex gap-2">
                  <input maxLength={6} required placeholder="6-digit OTP" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono" />
                  <button type="submit" className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-bold">Verify</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* NOTIFICATIONS TAB */}
      {tab === 'notifications' && (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <p className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">No email or SMS notifications logged yet.</p>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex items-start justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">{n.channel}</span>
                  <p className="font-bold text-sm text-slate-900 mt-1">{n.subject || 'SMS Alert'}</p>
                  <p className="text-xs text-slate-600 mt-0.5 whitespace-pre-line">{n.message}</p>
                </div>
                <span className="text-xs text-slate-400 shrink-0">{new Date(n.created_at).toLocaleDateString('en-IN')}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
