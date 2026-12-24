import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Tag, Sparkles, Flame } from 'lucide-react';
import api from '../api/client';
import HeroSlider from '../components/HeroSlider';
import ProductCard from '../components/ProductCard';

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [trending, setTrending] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/categories'),
      api.get('/products?trending=true&limit=8'),
      api.get('/products?featured=true&limit=8'),
      api.get('/coupons'),
    ])
      .then(([c, t, f, cp]) => {
        setCategories(c.data.categories || []);
        setTrending(t.data.products || []);
        setFeatured(f.data.products || []);
        setCoupons(cp.data.coupons || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <HeroSlider />

      {/* Shop By Category */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-600">Browse</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
              Shop by Category
            </h2>
          </div>
          <Link to="/products" className="text-sm font-semibold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1">
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/products?category=${cat.slug}`}
              className="group relative aspect-[3/4] rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all"
            >
              <img
                src={cat.image_url}
                alt={cat.name}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-900/85 via-navy-900/15 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <h3 className="text-xl font-extrabold tracking-tight">{cat.name}</h3>
                <p className="text-xs text-slate-200 mt-0.5">{cat.product_count} styles →</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Active Coupons Strip */}
      {coupons.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
          <div className="bg-gradient-to-r from-brand-600 via-rose-600 to-navy-900 rounded-3xl p-6 sm:p-8 text-white shadow-lg">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-brand-100">
                  <Tag className="w-4 h-4" /> Exclusive Offers
                </div>
                <h3 className="mt-1 text-2xl font-extrabold">Save Big With Promo Codes</h3>
                <p className="text-sm text-rose-100 mt-1">Apply any code right inside your bag or checkout page.</p>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                {coupons.slice(0, 3).map((cp) => (
                  <div
                    key={cp.code}
                    className="bg-white/15 backdrop-blur border border-dashed border-white/40 rounded-2xl px-4 py-3"
                  >
                    <p className="font-mono font-extrabold text-lg tracking-wide">{cp.code}</p>
                    <p className="text-xs text-rose-50 mt-0.5">{cp.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Trending Now */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-600 inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" /> Hot Picks
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
              Trending Now
            </h2>
          </div>
          <Link to="/products?trending=true" className="text-sm font-semibold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1">
            See More <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="aspect-[4/5] rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {trending.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* Split Promo Banners */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14 grid md:grid-cols-2 gap-6">
        <Link
          to="/products?category=men"
          className="group relative h-72 rounded-3xl overflow-hidden bg-navy-900 flex items-end p-8"
        >
          <img
            src="https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80"
            alt="Menswear"
            className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-900/90 to-transparent" />
          <div className="relative text-white">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-200">Men’s Edit</span>
            <h3 className="text-2xl sm:text-3xl font-extrabold mt-1">Smart Casuals & Sneakers</h3>
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-white">
              Shop Men <ArrowRight className="w-4 h-4" />
            </p>
          </div>
        </Link>

        <Link
          to="/products?category=lifestyle"
          className="group relative h-72 rounded-3xl overflow-hidden bg-slate-900 flex items-end p-8"
        >
          <img
            src="https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1000&q=80"
            alt="Lifestyle"
            className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 to-transparent" />
          <div className="relative text-white">
            <span className="text-xs font-bold uppercase tracking-widest text-amber-300">Lifestyle</span>
            <h3 className="text-2xl sm:text-3xl font-extrabold mt-1">Watches, Totes & Shades</h3>
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-white">
              Shop Lifestyle <ArrowRight className="w-4 h-4" />
            </p>
          </div>
        </Link>
      </section>

      {/* Featured Favorites */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-600 inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Editor’s Choice
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
              Featured Collection
            </h2>
          </div>
          <Link to="/products?featured=true" className="text-sm font-semibold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1">
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          {featured.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    </div>
  );
}
