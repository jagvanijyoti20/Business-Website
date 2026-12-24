import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';

const SLIDES = [
  {
    badge: 'NEW SEASON DROP • UP TO 50% OFF',
    title: 'Elevate Your Everyday Style',
    subtitle: 'Curated shirts, dresses, sneakers & essentials inspired by top Indian fashion trends.',
    cta: 'Shop Collection',
    link: '/products',
    image: 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?auto=format&fit=crop&w=1600&q=85',
    accent: 'from-navy-900/85 via-navy-900/50 to-transparent',
  },
  {
    badge: 'WOMEN’S EDIT • FESTIVE & WORKWEAR',
    title: 'Effortless Prints & Tailored Silhouettes',
    subtitle: 'Discover breezy wrap dresses, embroidered kurtas, and crisp linen blazers.',
    cta: 'Explore Women',
    link: '/products?category=women',
    image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1600&q=85',
    accent: 'from-rose-950/80 via-rose-900/40 to-transparent',
  },
  {
    badge: 'BEAUTY & LIFESTYLE ESSENTIALS',
    title: 'Glow Smarter, Travel Better',
    subtitle: 'Dermatologist-loved serums, velvet matte lipsticks, watches, bags & sunglasses.',
    cta: 'Shop Beauty',
    link: '/products?category=beauty',
    image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=1600&q=85',
    accent: 'from-slate-950/80 via-slate-900/45 to-transparent',
  },
];

export default function HeroSlider() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  const slide = SLIDES[index];

  return (
    <section className="relative h-[420px] sm:h-[500px] lg:h-[540px] w-full overflow-hidden bg-navy-900">
      <img
        key={slide.image}
        src={slide.image}
        alt={slide.title}
        className="w-full h-full object-cover object-center transition-all duration-700"
      />
      <div className={`absolute inset-0 bg-gradient-to-r ${slide.accent}`} />

      <div className="absolute inset-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center">
        <div className="max-w-xl text-white">
          <span className="inline-block px-3.5 py-1 rounded-full bg-white/15 backdrop-blur border border-white/25 text-xs font-bold tracking-wider mb-4">
            {slide.badge}
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight">
            {slide.title}
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-100/90 leading-relaxed">
            {slide.subtitle}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to={slide.link}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-lg transition-all"
            >
              {slide.cta} <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/products?trending=true"
              className="inline-flex items-center px-6 py-3 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur border border-white/30 text-white font-semibold text-sm transition-all"
            >
              Trending Now
            </Link>
          </div>
        </div>
      </div>

      {/* Arrows */}
      <button
        onClick={() => setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
        className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/35 backdrop-blur text-white items-center justify-center transition-all"
        aria-label="Previous slide"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button
        onClick={() => setIndex((prev) => (prev + 1) % SLIDES.length)}
        className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/35 backdrop-blur text-white items-center justify-center transition-all"
        aria-label="Next slide"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Dots */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex gap-2">
        {SLIDES.map((s, i) => (
          <button
            key={s.title}
            onClick={() => setIndex(i)}
            className={`h-2 rounded-full transition-all ${
              i === index ? 'w-8 bg-brand-500' : 'w-2 bg-white/55 hover:bg-white'
            }`}
            aria-label={`Slide ${i + 1}`}
          />
        ))}
      </div>
    </section>
  );
}
