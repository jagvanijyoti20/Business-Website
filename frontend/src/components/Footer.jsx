import { Link } from 'react-router-dom';
import { Truck, RotateCcw, ShieldCheck, Headphones } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-navy-900 text-slate-300 mt-16">
      {/* Trust Strip */}
      <div className="border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { icon: Truck, title: 'Free Delivery', desc: 'On all orders above ₹999' },
            { icon: RotateCcw, title: 'Easy 7-Day Returns', desc: 'Hassle-free pickup & refunds' },
            { icon: ShieldCheck, title: '100% Secure Payments', desc: 'Razorpay UPI, Cards & COD' },
            { icon: Headphones, title: '24/7 Support', desc: 'Email & SMS order alerts' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-slate-800 flex items-center justify-center text-brand-400 shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="text-xs text-slate-400">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div>
          <span className="text-2xl font-extrabold text-white tracking-tight">
            Shop<span className="text-brand-500">Sphere</span>
          </span>
          <p className="mt-3 text-sm text-slate-400 leading-relaxed">
            Your modern destination for fashion, beauty, and everyday lifestyle essentials across India.
          </p>
        </div>

        <div>
          <h4 className="text-white text-sm font-semibold uppercase tracking-wider mb-3">Shop</h4>
          <ul className="space-y-2 text-sm">
            {['men', 'women', 'kids', 'beauty', 'lifestyle'].map((slug) => (
              <li key={slug}>
                <Link to={`/products?category=${slug}`} className="capitalize hover:text-white transition-colors">
                  {slug}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-white text-sm font-semibold uppercase tracking-wider mb-3">Account</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/account?tab=orders" className="hover:text-white">Track Orders</Link></li>
            <li><Link to="/account?tab=wishlist" className="hover:text-white">My Wishlist</Link></li>
            <li><Link to="/account?tab=addresses" className="hover:text-white">Addresses</Link></li>
            <li><Link to="/cart" className="hover:text-white">Shopping Bag</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white text-sm font-semibold uppercase tracking-wider mb-3">Offers</h4>
          <p className="text-sm text-slate-400">Use these codes at checkout:</p>
          <div className="mt-3 space-y-2 text-xs">
            <div className="inline-block bg-slate-800 px-3 py-1.5 rounded-lg border border-dashed border-slate-600 mr-2">
              <span className="font-bold text-white">WELCOME10</span> — 10% OFF
            </div>
            <div className="inline-block bg-slate-800 px-3 py-1.5 rounded-lg border border-dashed border-slate-600">
              <span className="font-bold text-white">FLAT300</span> — ₹300 OFF
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-800 py-5 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} ShopSphere E-Commerce. Built with React, Tailwind CSS, Node.js & MySQL.
      </div>
    </footer>
  );
}
