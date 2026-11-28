import React from "react";
import { Link } from "react-router-dom";
import { Sprout, ArrowRight } from "lucide-react";
import heroFarmland from "../assets/images/hero_farmland.webp";
import { SUPPORTED_LANGUAGES } from "../i18n/translations";
import { useLanguage } from "../context/LanguageContext";
import { usePageMeta } from "../utils/seo";

// ─── Service card data ───────────────────────────────────────────────────────

const SERVICES = [
  {
    emoji: "📋",
    title: "Government Schemes",
    description:
      "Check your eligibility for PM-KISAN, crop insurance & more in 4 easy steps.",
    href: "/schemes",
    bg: "#EAF4EE",
    accent: "#2D6A4F",
  },
  {
    emoji: "🌱",
    title: "Crop Advisor",
    description:
      "Get personalised sowing advice based on your soil, season & district.",
    href: "/crop-advisor",
    bg: "#FFF7ED",
    accent: "#B86E00",
  },
  {
    emoji: "🏭",
    title: "Warehouses",
    description:
      "Find nearby godowns & cold storage with live availability & rates.",
    href: "/warehouses",
    bg: "#EEF2FF",
    accent: "#4338CA",
  },
  {
    emoji: "🛡️",
    title: "Crop Insurance",
    description:
      "Understand PMFBY, file claims & track payouts — in your language.",
    href: "/insurance",
    bg: "#FEF2F2",
    accent: "#B91C1C",
  },
  {
    emoji: "💰",
    title: "Kisan Loans",
    description:
      "Compare Kisan Credit Card rates & apply for farm loans near you.",
    href: "/loans",
    bg: "#F0FDF4",
    accent: "#15803D",
  },
  {
    emoji: "🧘",
    title: "Well-Being",
    description:
      "Free counselling, stress support & mental health resources for farmers.",
    href: "/wellbeing",
    bg: "#FDF4FF",
    accent: "#7E22CE",
  },
] as const;

// ─── Component ───────────────────────────────────────────────────────────────

export function LandingPage() {
  usePageMeta({
    title: "BhoomiBandhu — A Trusted Friend for Every Farmer",
    description:
      "BhoomiBandhu helps Indian farmers access government schemes, crop insurance, warehouse booking, Kisan loans, crop advice, and mental well-being support — all in your regional language.",
    canonicalPath: "/",
  });

  const { language, setLanguage } = useLanguage();

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1B2A20] flex flex-col">
      {/* ── Full-bleed full-screen Hero with aerial farmland background ── */}
      <section
        aria-label="Hero"
        className="relative min-h-screen w-full bg-cover bg-center flex flex-col p-3 sm:p-5 md:p-7 overflow-hidden"
        style={{ backgroundImage: `url(${heroFarmland})` }}
      >
        {/* Dark-green gradient overlay for rich contrast and legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#0E261A]/65 via-[#133826]/45 to-[#0B2015]/85"
        />

        {/* Inner rounded white border frame */}
        <div
          className="
            relative z-10 flex-1 w-full max-w-6xl mx-auto
            rounded-3xl border-2 border-white/80
            bg-black/5 shadow-[0_20px_70px_rgba(0,0,0,0.35)]
            flex flex-col justify-between
            p-4 sm:p-6 md:p-8
          "
        >
          {/* ── Floating frosted-glass pill navbar inside hero frame ── */}
          <header className="w-full max-w-4xl mx-auto animate-fade-in">
            <nav
              aria-label="Main navigation"
              className="
                flex items-center justify-between gap-3
                rounded-full px-4 sm:px-5 py-2.5
                backdrop-blur-md bg-white/80
                border border-white/70
                shadow-[0_8px_30px_rgba(0,0,0,0.12)]
              "
            >
              <Link
                to="/"
                className="
                  flex items-center gap-2 text-[#2D6A4F] font-display font-bold text-base sm:text-lg shrink-0
                  transition-transform duration-200 hover:scale-[1.02]
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D6A4F] rounded-full
                "
              >
                <Sprout className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>BhoomiBandhu</span>
              </Link>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to="/auth?mode=login"
                  className="
                    min-h-[38px] px-4 sm:px-5 rounded-full text-sm font-semibold
                    bg-[#C85A32] hover:bg-[#B34D28] text-white
                    shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.03] active:scale-[0.98]
                    inline-flex items-center justify-center
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C85A32]
                  "
                >
                  Log In
                </Link>
                <Link
                  to="/auth?mode=register"
                  className="
                    min-h-[38px] px-4 sm:px-5 rounded-full text-sm font-semibold
                    border border-[#2D6A4F]/70 text-[#1B2A20] bg-white/60 hover:bg-[#EAF4EE]
                    transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.03] active:scale-[0.98]
                    inline-flex items-center justify-center
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D6A4F]
                  "
                >
                  Register
                </Link>
              </div>
            </nav>
          </header>

          {/* ── Centered hero headline & CTAs ── */}
          <div className="my-auto py-10 sm:py-14 px-2 text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full backdrop-blur-md bg-white/15 border border-white/30 text-white/95 text-xs sm:text-sm font-medium mb-5 animate-fade-slide-up">
              <Sprout className="w-4 h-4 text-[#A7E3BE]" aria-hidden="true" />
              <span>Built for Indian Farmers · 11 Regional Languages</span>
            </div>

            <h1 className="text-3xl sm:text-5xl md:text-6xl font-display font-bold text-white leading-[1.12] tracking-tight drop-shadow-[0_4px_20px_rgba(0,0,0,0.45)] animate-fade-slide-up [animation-delay:80ms]">
              A Trusted Friend for Every Farmer
            </h1>

            <p className="mt-4 sm:mt-5 text-base sm:text-lg md:text-xl text-white/90 max-w-2xl mx-auto leading-relaxed drop-shadow-sm animate-fade-slide-up [animation-delay:160ms]">
              Government schemes, crop advice, warehouse booking, insurance &amp; well-being — all in plain language you trust.
            </p>

            {/* Primary CTA buttons */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-4 animate-fade-slide-up [animation-delay:240ms]">
              <Link
                to="/auth?mode=login"
                className="
                  w-full sm:w-auto min-w-[175px] min-h-[50px] px-7 rounded-full
                  bg-[#C85A32] hover:bg-[#B34D28] text-white
                  font-semibold text-base shadow-[0_10px_28px_rgba(200,90,50,0.38)]
                  inline-flex items-center justify-center gap-2
                  transition-all duration-300 hover:-translate-y-1 hover:scale-[1.03] active:scale-[0.98]
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white
                "
              >
                <span>Log In</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>

              <Link
                to="/auth?mode=register"
                className="
                  w-full sm:w-auto min-w-[195px] min-h-[50px] px-7 rounded-full
                  border-2 border-white/90 text-white
                  backdrop-blur-sm bg-white/10 hover:bg-white/25
                  font-semibold text-base shadow-sm
                  inline-flex items-center justify-center
                  transition-all duration-300 hover:-translate-y-1 hover:scale-[1.03] active:scale-[0.98]
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white
                "
              >
                Register Free
              </Link>
            </div>
          </div>

          {/* ── Frosted pill language switcher strip at bottom of hero frame ── */}
          <div className="w-full max-w-4xl mx-auto animate-fade-slide-up [animation-delay:320ms]">
            <div
              className="
                backdrop-blur-md bg-white/80
                border border-white/70
                rounded-3xl sm:rounded-full
                px-3 sm:px-5 py-2.5
                shadow-[0_8px_30px_rgba(0,0,0,0.16)]
              "
            >
              <div
                className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2"
                role="group"
                aria-label="Choose your language"
              >
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2D6A4F] px-2 hidden md:inline">
                  Language:
                </span>
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const active = lang.code === language;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => setLanguage(lang.code)}
                      aria-pressed={active}
                      title={lang.englishName}
                      className={`
                        min-h-[34px] px-3 py-1 rounded-full text-xs sm:text-sm font-semibold
                        transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 active:scale-95
                        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D6A4F]
                        ${
                          active
                            ? "bg-[#2D6A4F] text-white shadow-sm"
                            : "bg-white/75 text-[#1B2A20] border border-[#2D6A4F]/15 hover:bg-[#EAF4EE] hover:text-[#2D6A4F]"
                        }
                      `}
                    >
                      <span aria-hidden="true">{lang.nativeName}</span>
                      <span className="sr-only">{lang.englishName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 6 Visual Service Cards below the hero ── */}
      <main className="flex-1 bg-[#FAF8F3]">
        <section
          aria-label="Our services"
          className="px-4 sm:px-6 py-14 sm:py-16"
        >
          <div className="max-w-5xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <p className="text-xs font-bold uppercase tracking-widest text-[#2D6A4F] mb-2">
                Farmer Services
              </p>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#1B2A20]">
                Everything your farm needs, in one calm place
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {SERVICES.map((service) => (
                <Link
                  key={service.href}
                  to={service.href}
                  className="
                    group flex flex-col items-start text-left
                    rounded-3xl p-6 gap-4
                    border border-[#2D6A4F]/10
                    shadow-sm hover:shadow-xl
                    transition-all duration-300 ease-out
                    hover:-translate-y-1.5 hover:scale-[1.02]
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D6A4F]
                  "
                  style={{
                    backgroundColor: service.bg,
                    color: service.accent,
                  }}
                  aria-label={service.title}
                >
                  <div className="w-14 h-14 rounded-2xl bg-white/80 shadow-xs flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                    <span
                      className="text-3xl leading-none select-none"
                      role="img"
                      aria-hidden="true"
                    >
                      {service.emoji}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <p className="font-display font-bold text-lg leading-snug flex items-center gap-1.5">
                      <span>{service.title}</span>
                      <ArrowRight
                        className="w-4 h-4 opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0"
                        aria-hidden="true"
                      />
                    </p>
                    <p className="text-sm leading-relaxed text-[#4A5A4F]">
                      {service.description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ── */}
      <footer className="py-7 px-4 border-t border-[#2D6A4F]/10 bg-[#FAF8F3] text-center text-xs text-[#4A5A4F]">
        <p>
          © {new Date().getFullYear()} BhoomiBandhu — Built with ❤️ for Indian Farmers
        </p>
        <p className="mt-1.5 flex items-center justify-center gap-3">
          <Link to="/auth?mode=login" className="underline hover:text-[#2D6A4F] transition-colors">
            Log In
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/auth?mode=register" className="underline hover:text-[#2D6A4F] transition-colors">
            Register
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/help" className="underline hover:text-[#2D6A4F] transition-colors">
            Help
          </Link>
        </p>
      </footer>
    </div>
  );
}
