import { useEffect, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { MapPin, CreditCard, Banknote, Plus, ShieldCheck, CheckCircle2, X } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatINR, loadRazorpayScript } from '../utils/format';

export default function CheckoutPage() {
  const { user, isAuthenticated } = useAuth();
  const { cartItems, cartSummary, refreshCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrForm, setAddrForm] = useState({
    full_name: user?.name || '',
    phone: user?.phone || '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    pincode: '',
    label: 'Home',
    is_default: true,
  });

  const [couponCode, setCouponCode] = useState(location.state?.couponCode || '');
  const [summary, setSummary] = useState(cartSummary);
  const [paymentMethod, setPaymentMethod] = useState('razorpay');
  const [placing, setPlacing] = useState(false);

  // Built-in Razorpay Test Simulator modal when live/test Razorpay keys aren't set in .env
  const [mockPayment, setMockPayment] = useState(null);
  const [mockMethod, setMockMethod] = useState('UPI');

  const loadAddresses = async () => {
    const { data } = await api.get('/addresses');
    setAddresses(data.addresses || []);
    if (data.addresses?.length) {
      const def = data.addresses.find((a) => a.is_default) || data.addresses[0];
      setSelectedAddressId(def.id);
    } else {
      setShowAddAddress(true);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/auth');
      return;
    }
    loadAddresses();
  }, [isAuthenticated]);

  useEffect(() => {
    if (couponCode && cartItems.length > 0) {
      api
        .post('/coupons/apply', { code: couponCode })
        .then(({ data }) => setSummary(data.summary))
        .catch(() => setSummary(cartSummary));
    } else {
      setSummary(cartSummary);
    }
  }, [cartSummary, couponCode, cartItems.length]);

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/addresses', addrForm);
      showToast('Address saved!');
      setShowAddAddress(false);
      await loadAddresses();
      setSelectedAddressId(data.address.id);
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddressId) {
      return showToast('Please select or add a delivery address.', 'error');
    }
    setPlacing(true);
    try {
      const { data } = await api.post('/orders', {
        addressId: selectedAddressId,
        couponCode: couponCode || undefined,
        paymentMethod,
      });

      if (paymentMethod === 'cod') {
        await refreshCart();
        showToast(data.message);
        return navigate('/account?tab=orders');
      }

      // Razorpay Flow
      if (data.razorpay?.mode === 'mock') {
        setMockPayment({ order: data.order, razorpay: data.razorpay });
        setPlacing(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        showToast('Could not load Razorpay checkout script.', 'error');
        return;
      }

      const rzp = new window.Razorpay({
        key: data.razorpay.keyId,
        amount: data.razorpay.amount,
        currency: 'INR',
        name: 'ShopSphere',
        description: `Order #${data.order.order_number}`,
        order_id: data.razorpay.id,
        prefill: { name: user.name, email: user.email, contact: user.phone },
        theme: { color: '#e11d48' },
        handler: async (response) => {
          try {
            await api.post('/payments/razorpay/verify', {
              orderId: data.order.id,
              ...response,
              method_detail: 'Razorpay',
            });
            await refreshCart();
            showToast('Payment verified & order confirmed!');
            navigate('/account?tab=orders');
          } catch (err) {
            showToast(getApiError(err), 'error');
          }
        },
      });
      rzp.open();
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setPlacing(false);
    }
  };

  const handleCompleteMockPayment = async () => {
    try {
      await api.post('/payments/razorpay/verify', {
        orderId: mockPayment.order.id,
        razorpay_order_id: mockPayment.razorpay.id,
        razorpay_payment_id: `pay_mock_${Date.now()}`,
        razorpay_signature: 'mock_signature',
        method_detail: mockMethod,
      });
      setMockPayment(null);
      await refreshCart();
      showToast('Payment verified! Order confirmed.');
      navigate('/account?tab=orders');
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  if (cartItems.length === 0 && !mockPayment) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h2 className="text-2xl font-extrabold text-navy-900">Nothing to checkout</h2>
        <Link to="/products" className="mt-5 inline-block px-6 py-3 rounded-full bg-brand-600 text-white font-semibold">
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 mb-6">Secure Checkout</h1>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Delivery Address */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-extrabold text-slate-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-brand-600" /> 1. Delivery Address
              </h2>
              <button
                onClick={() => setShowAddAddress((v) => !v)}
                className="text-xs font-bold text-brand-600 hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Add New
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {addresses.map((a) => (
                <label
                  key={a.id}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    selectedAddressId === a.id
                      ? 'border-brand-600 bg-brand-50/40'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="radio"
                      checked={selectedAddressId === a.id}
                      onChange={() => setSelectedAddressId(a.id)}
                      className="mt-1 accent-brand-600"
                    />
                    <div className="text-sm">
                      <p className="font-bold text-slate-900">
                        {a.full_name}{' '}
                        <span className="ml-1 px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold uppercase text-slate-600">
                          {a.label}
                        </span>
                      </p>
                      <p className="text-slate-600 mt-0.5">
                        {a.line1}{a.line2 ? `, ${a.line2}` : ''}
                      </p>
                      <p className="text-slate-600">
                        {a.city}, {a.state} - {a.pincode}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">Phone: {a.phone}</p>
                    </div>
                  </div>
                </label>
              ))}
            </div>

            {showAddAddress && (
              <form onSubmit={handleSaveAddress} className="mt-5 pt-5 border-t border-slate-200 grid sm:grid-cols-2 gap-3">
                <input required placeholder="Full Name" value={addrForm.full_name} onChange={(e) => setAddrForm((f) => ({ ...f, full_name: e.target.value }))} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                <input required placeholder="Mobile Number" value={addrForm.phone} onChange={(e) => setAddrForm((f) => ({ ...f, phone: e.target.value }))} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                <input required placeholder="House / Flat / Street Address" value={addrForm.line1} onChange={(e) => setAddrForm((f) => ({ ...f, line1: e.target.value }))} className="sm:col-span-2 px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                <input placeholder="Area / Colony (Optional)" value={addrForm.line2} onChange={(e) => setAddrForm((f) => ({ ...f, line2: e.target.value }))} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                <input required placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm((f) => ({ ...f, city: e.target.value }))} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                <input required placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm((f) => ({ ...f, state: e.target.value }))} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                <input required placeholder="Pincode" value={addrForm.pincode} onChange={(e) => setAddrForm((f) => ({ ...f, pincode: e.target.value }))} className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                <div className="sm:col-span-2 flex gap-2 justify-end">
                  <button type="button" onClick={() => setShowAddAddress(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold">Cancel</button>
                  <button type="submit" className="px-5 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold">Save Address</button>
                </div>
              </form>
            )}
          </div>

          {/* 2. Payment Method */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="font-extrabold text-slate-900 flex items-center gap-2 mb-4">
              <CreditCard className="w-5 h-5 text-brand-600" /> 2. Payment Method
            </h2>
            <div className="space-y-3">
              <label className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer ${paymentMethod === 'razorpay' ? 'border-brand-600 bg-brand-50/40' : 'border-slate-200'}`}>
                <input type="radio" checked={paymentMethod === 'razorpay'} onChange={() => setPaymentMethod('razorpay')} className="mt-1 accent-brand-600" />
                <div className="flex-1">
                  <p className="font-bold text-slate-900">Razorpay Online Payment</p>
                  <p className="text-xs text-slate-500 mt-0.5">UPI (GPay / PhonePe / Paytm), Debit & Credit Cards, Net Banking</p>
                </div>
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              </label>

              <label className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer ${paymentMethod === 'cod' ? 'border-brand-600 bg-brand-50/40' : 'border-slate-200'}`}>
                <input type="radio" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} className="mt-1 accent-brand-600" />
                <div className="flex-1">
                  <p className="font-bold text-slate-900 flex items-center gap-2">Cash on Delivery (COD)</p>
                  <p className="text-xs text-slate-500 mt-0.5">Pay with cash or UPI when your package arrives at your doorstep.</p>
                </div>
                <Banknote className="w-5 h-5 text-amber-600 shrink-0" />
              </label>
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 h-fit space-y-4">
          <h3 className="font-extrabold text-slate-900">Order Summary ({cartItems.length})</h3>
          <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
            {cartItems.map((i) => (
              <div key={i.cart_item_id} className="flex gap-3 text-xs">
                <img src={i.image_url} alt="" className="w-12 h-14 rounded-lg object-cover shrink-0 bg-slate-100" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{i.title}</p>
                  <p className="text-slate-500">{i.size} / {i.color} × {i.qty}</p>
                  <p className="font-bold text-slate-900 mt-0.5">{formatINR(i.line_total)}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-2 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(summary.subtotal)}</span></div>
            {summary.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600 font-semibold">
                <span>Discount ({couponCode})</span>
                <span>−{formatINR(summary.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between"><span>Shipping</span><span>{summary.shippingFee === 0 ? 'FREE' : formatINR(summary.shippingFee)}</span></div>
            <div className="flex justify-between"><span>GST (5%)</span><span>{formatINR(summary.taxAmount)}</span></div>
            <div className="flex justify-between text-lg font-extrabold text-navy-900 pt-2 border-t border-slate-200">
              <span>Payable</span>
              <span>{formatINR(summary.totalAmount)}</span>
            </div>
          </div>

          <button
            onClick={handlePlaceOrder}
            disabled={placing}
            className="w-full py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold shadow-lg shadow-brand-600/20 transition-all"
          >
            {placing ? 'Processing...' : paymentMethod === 'cod' ? 'Place COD Order' : `Pay ${formatINR(summary.totalAmount)}`}
          </button>
          <p className="text-[11px] text-center text-slate-400">
            Protected by ShopSphere server-side price & HMAC signature verification.
          </p>
        </div>
      </div>

      {/* Test Mode Razorpay Simulator Modal (shown when keys aren't configured yet) */}
      {mockPayment && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl">
            <div className="bg-navy-900 text-white p-5 flex justify-between items-center">
              <div>
                <p className="text-xs text-brand-300 font-bold uppercase tracking-wider">Razorpay Test Simulator</p>
                <p className="text-lg font-extrabold mt-0.5">{formatINR(mockPayment.order.total_amount)}</p>
              </div>
              <button onClick={() => setMockPayment(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-800">
                <b>Local Test Mode:</b> Add real <code>RAZORPAY_KEY_ID</code> &amp; <code>RAZORPAY_KEY_SECRET</code> in <code>backend/.env</code> anytime to launch live Razorpay Checkout.
              </p>
              <div className="space-y-2">
                {['UPI', 'Debit/Credit Card', 'Net Banking'].map((m) => (
                  <label key={m} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${mockMethod === m ? 'border-brand-600 bg-brand-50' : 'border-slate-200'}`}>
                    <input type="radio" checked={mockMethod === m} onChange={() => setMockMethod(m)} className="accent-brand-600" />
                    <span className="text-sm font-semibold text-slate-800">{m}</span>
                  </label>
                ))}
              </div>
              <button
                onClick={handleCompleteMockPayment}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" /> Simulate Successful Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
