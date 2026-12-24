import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, ShoppingBag, Tag, ArrowRight, Truck } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../utils/format';

export default function CartPage() {
  const { isAuthenticated } = useAuth();
  const { cartItems, cartSummary, updateQty, removeFromCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [coupons, setCoupons] = useState([]);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [summary, setSummary] = useState(cartSummary);

  useEffect(() => {
    api.get('/coupons').then((r) => setCoupons(r.data.coupons || []));
  }, []);

  useEffect(() => {
    if (!appliedCoupon) setSummary(cartSummary);
  }, [cartSummary, appliedCoupon]);

  const handleApplyCoupon = async (code) => {
    try {
      const { data } = await api.post('/coupons/apply', { code });
      setAppliedCoupon(data.coupon);
      setSummary(data.summary);
      setCouponInput(data.coupon.code);
      showToast(data.message);
    } catch (err) {
      setAppliedCoupon(null);
      setSummary(cartSummary);
      showToast(getApiError(err), 'error');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
        <h2 className="mt-4 text-2xl font-extrabold text-navy-900">Your Shopping Bag</h2>
        <p className="mt-2 text-sm text-slate-500">Sign in to view your saved items and checkout securely.</p>
        <Link to="/auth" className="mt-6 inline-block px-6 py-3 rounded-full bg-brand-600 text-white font-semibold">
          Sign In to Continue
        </Link>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
        <h2 className="mt-4 text-2xl font-extrabold text-navy-900">Your bag is empty</h2>
        <p className="mt-2 text-sm text-slate-500">Explore Men, Women, Kids, Beauty & Lifestyle collections.</p>
        <Link to="/products" className="mt-6 inline-block px-6 py-3 rounded-full bg-brand-600 text-white font-semibold">
          Start Shopping
        </Link>
      </div>
    );
  }

  const remainingForFree = Math.max(0, 999 - (summary.subtotal - summary.discountAmount));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 mb-6">
        Shopping Bag <span className="text-slate-400 font-medium text-lg">({cartItems.length} styles)</span>
      </h1>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Items List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 flex items-center gap-2.5 text-sm text-emerald-800 font-medium">
            <Truck className="w-4 h-4 shrink-0" />
            {remainingForFree === 0
              ? 'Yay! You unlocked FREE Delivery on this order!'
              : `Add ${formatINR(remainingForFree)} more to unlock FREE Delivery!`}
          </div>

          {cartItems.map((item) => (
            <div
              key={item.cart_item_id}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex gap-4"
            >
              <Link to={`/products/${item.slug}`} className="w-24 h-28 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                <img src={item.image_url} alt={item.title} className="w-full h-full object-cover" />
              </Link>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">{item.brand}</p>
                    <Link to={`/products/${item.slug}`} className="font-bold text-slate-900 hover:text-brand-600 line-clamp-1">
                      {item.title}
                    </Link>
                  </div>
                  <button
                    onClick={() => removeFromCart(item.cart_item_id)}
                    className="text-slate-400 hover:text-rose-600 p-1"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Size: <b className="text-slate-700">{item.size}</b> &nbsp;•&nbsp; Color: <b className="text-slate-700">{item.color}</b>
                </p>

                <div className="mt-4 flex items-center justify-between">
                  <div className="inline-flex items-center border border-slate-200 rounded-lg">
                    <button
                      onClick={() => updateQty(item.cart_item_id, item.qty - 1)}
                      className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 rounded-l-lg font-bold"
                    >
                      −
                    </button>
                    <span className="px-3 text-sm font-bold">{item.qty}</span>
                    <button
                      onClick={() => updateQty(item.cart_item_id, item.qty + 1)}
                      className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 rounded-r-lg font-bold"
                    >
                      +
                    </button>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-slate-900">{formatINR(item.line_total)}</p>
                    <p className="text-xs text-slate-400">{formatINR(item.unit_price)} each</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary & Coupons */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mb-3">
              <Tag className="w-4 h-4 text-brand-600" /> Apply Promo Code
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="e.g. WELCOME10"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono uppercase focus:outline-none focus:border-brand-500"
              />
              <button
                onClick={() => handleApplyCoupon(couponInput)}
                className="px-4 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-brand-600 transition-colors"
              >
                Apply
              </button>
            </div>
            {coupons.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {coupons.map((cp) => (
                  <button
                    key={cp.code}
                    onClick={() => handleApplyCoupon(cp.code)}
                    className="px-2.5 py-1 rounded-lg border border-dashed border-brand-300 bg-brand-50 text-brand-700 text-xs font-mono font-bold hover:bg-brand-100"
                    title={cp.description}
                  >
                    {cp.code}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">Order Summary</h3>
            <div className="flex justify-between text-sm text-slate-700">
              <span>Subtotal</span>
              <span>{formatINR(summary.subtotal)}</span>
            </div>
            {summary.discountAmount > 0 && (
              <div className="flex justify-between text-sm text-emerald-600 font-semibold">
                <span>Coupon ({appliedCoupon?.code})</span>
                <span>−{formatINR(summary.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm text-slate-700">
              <span>Shipping</span>
              <span>{summary.shippingFee === 0 ? <b className="text-emerald-600">FREE</b> : formatINR(summary.shippingFee)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-700">
              <span>Estimated GST (5%)</span>
              <span>{formatINR(summary.taxAmount)}</span>
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-between text-lg font-extrabold text-navy-900">
              <span>Total</span>
              <span>{formatINR(summary.totalAmount)}</span>
            </div>

            <button
              onClick={() => navigate('/checkout', { state: { couponCode: appliedCoupon?.code || '' } })}
              className="mt-4 w-full py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold inline-flex items-center justify-center gap-2 shadow-lg shadow-brand-600/20 transition-all"
            >
              Proceed to Checkout <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
