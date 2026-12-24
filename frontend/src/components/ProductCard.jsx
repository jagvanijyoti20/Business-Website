import { Link } from 'react-router-dom';
import { Heart, Star, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatINR } from '../utils/format';

export default function ProductCard({ product }) {
  const { wishlistIds, toggleWishlist, addToCart } = useCart();
  const isSaved = wishlistIds.has(product.id);

  const handleQuickAdd = (e) => {
    e.preventDefault();
    if (product.default_variant_id) {
      addToCart(product.default_variant_id, 1);
    }
  };

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col hover:shadow-xl hover:border-slate-300 transition-all duration-300"
    >
      <div className="relative aspect-[4/5] bg-slate-100 overflow-hidden">
        <img
          src={product.primary_image}
          alt={product.title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />

        {product.discount_pct > 0 && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-brand-600 text-white text-[11px] font-bold shadow">
            {product.discount_pct}% OFF
          </span>
        )}

        <button
          onClick={(e) => {
            e.preventDefault();
            toggleWishlist(product.id);
          }}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-white shadow flex items-center justify-center transition-colors"
          aria-label="Toggle wishlist"
        >
          <Heart
            className={`w-4 h-4 ${isSaved ? 'fill-brand-600 text-brand-600' : 'text-slate-600'}`}
          />
        </button>

        {product.avg_rating > 0 && (
          <div className="absolute bottom-3 left-3 flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/95 shadow text-xs font-bold text-slate-800">
            <span>{Number(product.avg_rating).toFixed(1)}</span>
            <Star className="w-3 h-3 fill-emerald-500 text-emerald-500" />
            <span className="text-slate-400 font-normal">| {product.review_count}</span>
          </div>
        )}

        {product.default_variant_id && product.total_stock > 0 && (
          <button
            onClick={handleQuickAdd}
            className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-navy-900 hover:bg-brand-600 text-white text-xs font-semibold shadow-lg"
          >
            <ShoppingBag className="w-3.5 h-3.5" /> Add
          </button>
        )}
      </div>

      <div className="p-3.5 flex flex-col flex-1">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{product.brand}</p>
        <h3 className="mt-0.5 text-sm font-medium text-slate-900 line-clamp-2 group-hover:text-brand-600 transition-colors">
          {product.title}
        </h3>
        <div className="mt-auto pt-2.5 flex items-baseline gap-2">
          <span className="text-base font-extrabold text-slate-900">
            {formatINR(product.effective_price)}
          </span>
          {product.sale_price !== null && product.sale_price < product.base_price && (
            <>
              <span className="text-xs text-slate-400 line-through">
                {formatINR(product.base_price)}
              </span>
              <span className="text-xs font-semibold text-emerald-600">
                Save {formatINR(product.base_price - product.sale_price)}
              </span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}
