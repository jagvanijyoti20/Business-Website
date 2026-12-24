import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X, Search } from 'lucide-react';
import api from '../api/client';
import ProductCard from '../components/ProductCard';

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filtersMeta, setFiltersMeta] = useState({ brands: [], sizes: [], colors: [], priceRange: { min: 0, max: 10000 } });
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const category = searchParams.get('category') || '';
  const q = searchParams.get('q') || '';
  const brand = searchParams.get('brand') || '';
  const size = searchParams.get('size') || '';
  const color = searchParams.get('color') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const minRating = searchParams.get('minRating') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = Number(searchParams.get('page') || 1);
  const trending = searchParams.get('trending') || '';
  const featured = searchParams.get('featured') || '';

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const clearAll = () => setSearchParams(category ? { category } : {});

  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data.categories || []));
  }, []);

  useEffect(() => {
    api
      .get('/products/filters', { params: category ? { category } : {} })
      .then((r) => setFiltersMeta(r.data));
  }, [category]);

  useEffect(() => {
    setLoading(true);
    api
      .get('/products', {
        params: { category, q, brand, size, color, maxPrice, minRating, sort, page, trending, featured, limit: 12 },
      })
      .then((r) => {
        setProducts(r.data.products || []);
        setPagination(r.data.pagination || { total: 0, page: 1, totalPages: 1 });
      })
      .finally(() => setLoading(false));
  }, [category, q, brand, size, color, maxPrice, minRating, sort, page, trending, featured]);

  const filterPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-extrabold text-sm uppercase tracking-wider text-navy-900">Filters</h3>
        <button onClick={clearAll} className="text-xs font-semibold text-brand-600 hover:underline">
          Clear All
        </button>
      </div>

      {/* Category */}
      <div>
        <h4 className="text-xs font-bold uppercase text-slate-500 mb-2.5">Category</h4>
        <div className="space-y-1.5">
          <button
            onClick={() => updateParam('category', '')}
            className={`w-full text-left px-3 py-1.5 rounded-lg text-sm ${!category ? 'bg-brand-50 text-brand-700 font-semibold' : 'text-slate-700 hover:bg-slate-100'}`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => updateParam('category', c.slug)}
              className={`w-full text-left px-3 py-1.5 rounded-lg text-sm flex justify-between ${category === c.slug ? 'bg-brand-50 text-brand-700 font-semibold' : 'text-slate-700 hover:bg-slate-100'}`}
            >
              <span>{c.name}</span>
              <span className="text-xs text-slate-400">{c.product_count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Price */}
      <div>
        <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
          Max Price: {maxPrice ? `₹${maxPrice}` : 'Any'}
        </h4>
        <input
          type="range"
          min="400"
          max="9000"
          step="100"
          value={maxPrice || 9000}
          onChange={(e) => updateParam('maxPrice', e.target.value === '9000' ? '' : e.target.value)}
          className="w-full accent-brand-600"
        />
        <div className="flex justify-between text-xs text-slate-400 mt-1">
          <span>₹400</span>
          <span>₹9,000+</span>
        </div>
      </div>

      {/* Brand */}
      <div>
        <h4 className="text-xs font-bold uppercase text-slate-500 mb-2.5">Brand</h4>
        <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
          {filtersMeta.brands.map((b) => (
            <label key={b} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="radio"
                name="brand"
                checked={brand === b}
                onChange={() => updateParam('brand', brand === b ? '' : b)}
                className="accent-brand-600"
              />
              {b}
            </label>
          ))}
          {brand && (
            <button onClick={() => updateParam('brand', '')} className="text-xs text-brand-600 hover:underline mt-1">
              Reset brand
            </button>
          )}
        </div>
      </div>

      {/* Size */}
      <div>
        <h4 className="text-xs font-bold uppercase text-slate-500 mb-2.5">Size</h4>
        <div className="flex flex-wrap gap-1.5">
          {filtersMeta.sizes.map((s) => (
            <button
              key={s}
              onClick={() => updateParam('size', size === s ? '' : s)}
              className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                size === s
                  ? 'bg-navy-900 border-navy-900 text-white'
                  : 'border-slate-200 text-slate-700 hover:border-slate-400'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Color */}
      <div>
        <h4 className="text-xs font-bold uppercase text-slate-500 mb-2.5">Color</h4>
        <div className="flex flex-wrap gap-2">
          {filtersMeta.colors.map((c) => (
            <button
              key={c.color}
              onClick={() => updateParam('color', color === c.color ? '' : c.color)}
              title={c.color}
              className={`flex items-center gap-1.5 px-2 py-1 rounded-full border text-xs transition-colors ${
                color === c.color ? 'border-brand-600 bg-brand-50 font-semibold' : 'border-slate-200'
              }`}
            >
              <span
                className="w-3 h-3 rounded-full border border-slate-300"
                style={{ backgroundColor: c.color_hex || '#cbd5e1' }}
              />
              {c.color}
            </button>
          ))}
        </div>
      </div>

      {/* Rating */}
      <div>
        <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Rating</h4>
        <div className="flex flex-wrap gap-2">
          {['4', '4.5'].map((r) => (
            <button
              key={r}
              onClick={() => updateParam('minRating', minRating === r ? '' : r)}
              className={`px-3 py-1 rounded-full border text-xs font-semibold ${
                minRating === r ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-200 text-slate-700'
              }`}
            >
              {r}★ & above
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 capitalize">
            {q ? `Results for "${q}"` : category || (trending ? 'Trending Now' : featured ? 'Featured Collection' : 'All Products')}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">{pagination.total} items found</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowMobileFilters(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold"
          >
            <SlidersHorizontal className="w-4 h-4" /> Filters
          </button>
          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium focus:outline-none focus:border-brand-500"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
            <option value="discount">Biggest Discount</option>
          </select>
        </div>
      </div>

      {/* Active Filter Chips */}
      {(brand || size || color || maxPrice || minRating || q) && (
        <div className="flex flex-wrap gap-2 mt-4">
          {[
            ['q', q, `Search: ${q}`],
            ['brand', brand, `Brand: ${brand}`],
            ['size', size, `Size: ${size}`],
            ['color', color, `Color: ${color}`],
            ['maxPrice', maxPrice, `Under ₹${maxPrice}`],
            ['minRating', minRating, `${minRating}★+`],
          ]
            .filter(([, val]) => val)
            .map(([key, , label]) => (
              <button
                key={key}
                onClick={() => updateParam(key, '')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
              >
                {label} <X className="w-3.5 h-3.5" />
              </button>
            ))}
        </div>
      )}

      <div className="mt-6 flex gap-8">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0">
          <div className="sticky top-28 bg-white rounded-2xl border border-slate-200 p-5">
            {filterPanel}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="flex-1">
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="aspect-[4/5] bg-slate-200 rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <Search className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="mt-3 text-lg font-bold text-slate-900">No matching products found</h3>
              <p className="text-sm text-slate-500 mt-1">Try clearing some filters or searching a different keyword.</p>
              <button
                onClick={clearAll}
                className="mt-5 px-5 py-2.5 rounded-full bg-brand-600 text-white text-sm font-semibold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <div className="mt-10 flex justify-center gap-2">
                  {[...Array(pagination.totalPages)].map((_, idx) => {
                    const pNum = idx + 1;
                    return (
                      <button
                        key={pNum}
                        onClick={() => updateParam('page', String(pNum))}
                        className={`w-10 h-10 rounded-xl text-sm font-semibold ${
                          page === pNum
                            ? 'bg-navy-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {pNum}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {showMobileFilters && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setShowMobileFilters(false)} />
          <div className="relative ml-auto w-80 max-w-full bg-white h-full overflow-y-auto p-6 shadow-2xl">
            <button
              onClick={() => setShowMobileFilters(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
            {filterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
