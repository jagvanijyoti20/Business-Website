import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Star, Heart, ShoppingBag, Truck, RotateCcw, ShieldCheck, CheckCircle2 } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../utils/format';
import ProductCard from '../components/ProductCard';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addToCart, wishlistIds, toggleWishlist } = useCart();
  const { showToast } = useToast();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [activeImage, setActiveImage] = useState('');
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = () => {
    setLoading(true);
    api
      .get(`/products/${slug}`)
      .then(({ data }) => {
        setProduct(data.product);
        setRelated(data.related || []);
        setActiveImage(data.product.images?.[0]?.image_url || '');
        const firstAvail = data.product.variants?.find((v) => v.stock_qty > 0) || data.product.variants?.[0];
        setSelectedVariant(firstAvail || null);
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProduct();
    window.scrollTo(0, 0);
  }, [slug]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      showToast('Please sign in to write a review.', 'info');
      return navigate('/auth');
    }
    setSubmittingReview(true);
    try {
      await api.post(`/products/${product.id}/reviews`, reviewForm);
      showToast('Review submitted!');
      setReviewForm({ rating: 5, title: '', comment: '' });
      loadProduct();
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 grid md:grid-cols-2 gap-10">
        <div className="aspect-[4/5] bg-slate-200 rounded-3xl animate-pulse" />
        <div className="space-y-4">
          <div className="h-8 bg-slate-200 rounded w-1/2 animate-pulse" />
          <div className="h-12 bg-slate-200 rounded w-3/4 animate-pulse" />
          <div className="h-32 bg-slate-200 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h2 className="text-2xl font-bold text-slate-900">Product not found</h2>
        <Link to="/products" className="mt-4 inline-block px-5 py-2.5 rounded-full bg-brand-600 text-white font-semibold">
          Back to Catalog
        </Link>
      </div>
    );
  }

  const isSaved = wishlistIds.has(product.id);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <nav className="text-xs text-slate-500 mb-6 flex gap-2">
        <Link to="/" className="hover:text-brand-600">Home</Link> /
        <Link to={`/products?category=${product.category_slug}`} className="hover:text-brand-600">{product.category_name}</Link> /
        <span className="text-slate-900 font-medium truncate">{product.title}</span>
      </nav>

      <div className="grid lg:grid-cols-2 gap-10">
        {/* Image Gallery */}
        <div className="space-y-4">
          <div className="aspect-[4/5] rounded-3xl overflow-hidden bg-slate-100 border border-slate-200">
            <img
              src={activeImage || product.images?.[0]?.image_url}
              alt={product.title}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images?.length > 1 && (
            <div className="flex gap-3 overflow-x-auto no-scrollbar">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  onClick={() => setActiveImage(img.image_url)}
                  className={`w-20 h-24 rounded-xl overflow-hidden border-2 shrink-0 ${
                    activeImage === img.image_url ? 'border-brand-600' : 'border-transparent'
                  }`}
                >
                  <img src={img.image_url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-brand-600">{product.brand}</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-navy-900 leading-tight">{product.title}</h1>

          <div className="mt-3 flex items-center gap-3">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-bold">
              {product.avg_rating.toFixed(1)} <Star className="w-3.5 h-3.5 fill-emerald-600" />
            </span>
            <span className="text-sm text-slate-500">{product.review_count} customer review(s)</span>
          </div>

          <div className="mt-5 pb-5 border-b border-slate-200 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-navy-900">
              {formatINR(selectedVariant?.price_override ?? product.effective_price)}
            </span>
            {product.sale_price !== null && product.sale_price < product.base_price && (
              <>
                <span className="text-lg text-slate-400 line-through">{formatINR(product.base_price)}</span>
                <span className="text-sm font-bold text-brand-600">({product.discount_pct}% OFF)</span>
              </>
            )}
          </div>
          <p className="text-xs text-emerald-600 font-semibold mt-2">Inclusive of all taxes (5% GST calculated at checkout)</p>

          {/* Variants Picker (Size + Color) */}
          <div className="mt-6">
            <div className="flex justify-between items-center mb-2.5">
              <p className="text-sm font-bold text-slate-900">Select Size & Color</p>
              {selectedVariant && (
                <span className={`text-xs font-semibold ${selectedVariant.stock_qty > 5 ? 'text-emerald-600' : selectedVariant.stock_qty > 0 ? 'text-amber-600' : 'text-rose-600'}`}>
                  {selectedVariant.stock_qty > 0 ? `${selectedVariant.stock_qty} left in stock` : 'Out of stock'}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {product.variants?.map((v) => {
                const active = selectedVariant?.id === v.id;
                return (
                  <button
                    key={v.id}
                    disabled={v.stock_qty === 0}
                    onClick={() => {
                      setSelectedVariant(v);
                      setQty(1);
                    }}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-200'
                        : 'border-slate-200 bg-white hover:border-slate-400'
                    } ${v.stock_qty === 0 ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-slate-300 shrink-0"
                      style={{ backgroundColor: v.color_hex || '#cbd5e1' }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">{v.size}</p>
                      <p className="text-[11px] text-slate-500 truncate">{v.color}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity + CTAs */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center border border-slate-300 rounded-xl bg-white">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3.5 py-2.5 text-lg font-bold text-slate-600 hover:text-navy-900"
              >
                −
              </button>
              <span className="px-3 font-bold text-sm">{qty}</span>
              <button
                onClick={() => setQty((q) => Math.min(selectedVariant?.stock_qty || 1, q + 1))}
                className="px-3.5 py-2.5 text-lg font-bold text-slate-600 hover:text-navy-900"
              >
                +
              </button>
            </div>

            <button
              disabled={!selectedVariant || selectedVariant.stock_qty === 0}
              onClick={() => selectedVariant && addToCart(selectedVariant.id, qty)}
              className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white font-bold shadow-lg shadow-brand-600/20 transition-all"
            >
              <ShoppingBag className="w-5 h-5" /> Add to Bag
            </button>

            <button
              onClick={() => toggleWishlist(product.id)}
              className={`px-4 py-3.5 rounded-xl border font-semibold inline-flex items-center gap-2 transition-colors ${
                isSaved ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
              }`}
            >
              <Heart className={`w-5 h-5 ${isSaved ? 'fill-brand-600 text-brand-600' : ''}`} />
            </button>
          </div>

          {/* Description */}
          <div className="mt-8 space-y-3 bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-bold text-slate-900">Product Details</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>
            {product.material_care && (
              <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                <strong className="text-slate-700">Material & Care:</strong> {product.material_care}
              </p>
            )}
          </div>

          {/* Promises */}
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            {[
              { icon: Truck, text: 'Free Delivery ₹999+' },
              { icon: RotateCcw, text: '7-Day Easy Return' },
              { icon: ShieldCheck, text: 'COD & Razorpay' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="bg-slate-100 rounded-xl p-3">
                <Icon className="w-5 h-5 text-navy-900 mx-auto" />
                <p className="text-[11px] font-semibold text-slate-700 mt-1">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 grid lg:grid-cols-3 gap-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 h-fit">
          <h3 className="text-lg font-extrabold text-navy-900">Write a Review</h3>
          <form onSubmit={handleReviewSubmit} className="mt-4 space-y-3">
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">Your Rating</label>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewForm((f) => ({ ...f, rating: n }))}
                    className="p-1"
                  >
                    <Star
                      className={`w-6 h-6 ${n <= reviewForm.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              placeholder="Review headline (optional)"
              value={reviewForm.title}
              onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-500"
            />
            <textarea
              rows="3"
              placeholder="Share fit, fabric quality, or experience..."
              value={reviewForm.comment}
              onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-500"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 rounded-xl bg-navy-900 hover:bg-brand-600 text-white text-sm font-semibold transition-colors"
            >
              {submittingReview ? 'Saving...' : 'Submit Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <h3 className="text-lg font-extrabold text-navy-900">Customer Reviews ({product.reviews?.length || 0})</h3>
          {product.reviews?.length === 0 ? (
            <p className="text-sm text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">
              No reviews yet — be the first to review this product!
            </p>
          ) : (
            product.reviews?.map((r) => (
              <div key={r.id} className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 text-white text-xs font-bold">
                      {r.rating} <Star className="w-3 h-3 fill-white" />
                    </span>
                    <span className="font-bold text-sm text-slate-900">{r.title || 'Customer Review'}</span>
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(r.created_at).toLocaleDateString('en-IN')}
                  </span>
                </div>
                {r.comment && <p className="mt-2 text-sm text-slate-600">{r.comment}</p>}
                <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">{r.user_name}</span>
                  {Boolean(r.is_verified_purchase) && (
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified Buyer
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="text-2xl font-extrabold text-navy-900 mb-6">You May Also Like</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
