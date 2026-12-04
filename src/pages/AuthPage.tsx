import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  LogIn,
  Sprout,
  UserPlus,
  Warehouse,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { LanguageSelector } from "../components/LanguageSelector";
import { INDIAN_STATES } from "../data/bhoomiData";
import type { TranslationKey } from "../i18n/translations";
import { getDefaultRouteForRole, type UserRole } from "../utils/roles";
import authBg from "../assets/images/auth_bg.webp";
import farmerMascot from "../assets/images/farmer_mascot.webp";

type PublicSignupRole = Extract<UserRole, "farmer" | "warehouse_owner">;

const SIGNUP_ROLES: Array<{
  role: PublicSignupRole;
  titleKey: TranslationKey;
  descKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    role: "farmer",
    titleKey: "auth.roleFarmer",
    descKey: "auth.roleFarmerDesc",
    icon: Sprout,
  },
  {
    role: "warehouse_owner",
    titleKey: "auth.roleOwner",
    descKey: "auth.roleOwnerDesc",
    icon: Warehouse,
  },
];

function GoogleMark() {
  return (
    <svg
      aria-hidden="true"
      className="w-5 h-5 shrink-0"
      viewBox="0 0 24 24"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.86c2.26-2.08 3.58-5.15 3.58-8.85Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.86-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.28V6.63H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.37l3.99-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.63l3.99 3.09C6.22 6.87 8.87 4.76 12 4.76Z"
      />
    </svg>
  );
}

export function AuthPage() {
  const {
    user,
    profile,
    isAdmin,
    signInWithGoogle,
    signUpWithEmail,
    logInWithEmail,
    resetPassword,
  } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlMode =
    searchParams.get("mode") === "register" ? "register" : "login";
  const resetToken = searchParams.get("resetToken") || "";
  const isRedirected = searchParams.get("redirect") === "1";
  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">(
    resetToken ? "reset" : urlMode
  );
  const [role, setRole] = useState<PublicSignupRole>("farmer");
  const [name, setName] = useState("");
  const [stateRegion, setStateRegion] = useState("");
  const [district, setDistrict] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  useEffect(() => {
    setMode((prev) =>
      resetToken ? "reset" : prev === "forgot" ? prev : urlMode
    );
  }, [urlMode, resetToken]);

  useEffect(() => {
    if (user && profile) {
      navigate(getDefaultRouteForRole(profile.role, isAdmin), {
        replace: true,
      });
    }
  }, [user, profile, isAdmin, navigate]);

  const switchMode = (nextMode: "login" | "register") => {
    setMode(nextMode);
    setSearchParams({ mode: nextMode }, { replace: true });
    setError("");
    setInfoMessage("");
  };

  const formatAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      msg.includes("auth/operation-not-allowed") ||
      msg.includes("FIREBASE_EMAIL_PASSWORD_DISABLED")
    ) {
      return "Incorrect email or password, or no account exists with this email yet. Please check your details or register below.";
    }
    if (
      msg.includes("auth/invalid-credential") ||
      msg.includes("auth/wrong-password") ||
      msg.includes("auth/user-not-found")
    ) {
      return "Incorrect email or password. Please check your credentials and try again.";
    }
    if (msg.includes("auth/email-already-in-use")) {
      return "An account with this email already exists. Please log in instead.";
    }
    if (msg.includes("auth/weak-password")) {
      return "Please choose a password with at least 6 characters.";
    }
    if (msg.includes("auth/popup-closed-by-user")) {
      return "Google Sign-In window was closed before completing.";
    }
    if (msg === "Failed to fetch" || msg.includes("NetworkError")) {
      return "Cannot reach the authentication server. Please try again in a moment.";
    }
    return msg;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");

    if (mode === "forgot") {
      if (!email.trim() || !email.includes("@")) {
        setError("Please enter a valid email address.");
        return;
      }
      setLoading(true);
      try {
        await resetPassword(email);
        setInfoMessage(
          "Password reset instructions have been sent to your email."
        );
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === "reset") {
      if (!resetToken) {
        setError("This password reset link is invalid or expired.");
        return;
      }
      if (password.length < 6) {
        setError("Password must be at least 6 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match. Please re-type carefully.");
        return;
      }

      setLoading(true);
      try {
        const response = await fetch("/api/auth/confirm-reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resetToken, newPassword: password }),
        });
        const result = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!response.ok) {
          throw new Error(result.error || "Unable to reset the password.");
        }
        setPassword("");
        setConfirmPassword("");
        setMode("login");
        setSearchParams({ mode: "login" }, { replace: true });
        setInfoMessage("Your password has been reset. Please sign in.");
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (mode === "register") {
      if (!name.trim()) {
        setError("Please enter your full name.");
        return;
      }
      if (!stateRegion.trim()) {
        setError("Please select your state or region.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match. Please re-type carefully.");
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === "login") {
        await logInWithEmail(email, password);
      } else {
        await signUpWithEmail({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          state: stateRegion.trim(),
          district: district.trim(),
        });
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError("");
    setInfoMessage("");
    setLoading(true);
    try {
      const selectedRole: PublicSignupRole =
        mode === "register" ? role : "farmer";
      await signInWithGoogle(
        selectedRole,
        stateRegion.trim(),
        district.trim()
      );
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="relative min-h-screen w-full bg-cover bg-center text-[#1B2A20] flex flex-col overflow-x-hidden"
      style={{ backgroundImage: `url(${authBg})` }}
    >
      {/* Blurred mint-cream glass overlay */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-[#E3F1E6]/75 via-[#FAF8F5]/65 to-[#E3F1E6]/85 backdrop-blur-sm"
      />

      {/* Top header: BhoomiBandhu logo left, Language dropdown right */}
      <header className="relative z-20 h-16 px-4 sm:px-8 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-white/75 backdrop-blur-md border border-white/80 shadow-xs text-[#1B4332] font-display font-bold text-base sm:text-lg transition-transform duration-200 hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332]"
        >
          <Sprout className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>BhoomiBandhu</span>
        </Link>

        <div className="shrink-0">
          <LanguageSelector />
        </div>
      </header>

      {/* Centered frosted-glass split card */}
      <main className="relative z-10 flex-1 w-full flex items-center justify-center px-4 py-6 sm:py-10">
        <section
          aria-label="Authentication"
          className="
            w-full max-w-4xl
            bg-white/55 backdrop-blur-xl
            border border-white/75
            rounded-3xl p-3 sm:p-4 md:p-5
            shadow-[0_24px_64px_rgba(27,67,50,0.18)]
            grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-5 items-stretch
            animate-fade-slide-up
          "
        >
          {/* ── Left Side: Form card (Warm Cream) ── */}
          <div className="md:col-span-7 bg-[#FAF8F5]/90 rounded-2xl p-5 sm:p-7 border border-[#1B4332]/10 flex flex-col justify-between">
            <div>
              <h1 className="text-2xl sm:text-[26px] font-display font-bold text-[#1B4332]">
                {mode === "login"
                  ? t("auth.welcomeBack")
                  : mode === "register"
                  ? t("auth.createAccount")
                  : mode === "reset"
                  ? "Choose a new password"
                  : t("auth.resetPassword")}
              </h1>
              <p className="text-sm text-[#4A5A4F] mt-1 mb-5">
                {mode === "login"
                  ? t("auth.loginSubtitle")
                  : mode === "register"
                  ? t("auth.registerSubtitle")
                  : mode === "reset"
                  ? "Choose a new password for your account."
                  : t("auth.forgotSubtitle")}
              </p>

              {isRedirected && !error && !infoMessage && (
                <div
                  role="status"
                  className="mb-4 p-3.5 rounded-xl bg-[#E3F1E6] border border-[#1B4332]/25 text-[#1B4332] text-sm font-medium flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#1B4332]" />
                  <span>{t("auth.redirectBanner")}</span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {infoMessage && (
                <div
                  role="status"
                  className="mb-4 p-3.5 rounded-xl bg-[#E3F1E6] border border-[#1B4332]/25 text-[#1B4332] text-sm flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#1B4332]" />
                  <span>{infoMessage}</span>
                </div>
              )}

              {/* Role toggle (only in register mode) */}
              {mode === "register" && (
                <div className="mb-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#4A5A4F] mb-2">
                    {t("auth.registeringAs")}
                  </p>
                  <div
                    role="radiogroup"
                    aria-label={t("auth.registeringAs")}
                    className="grid grid-cols-2 gap-2.5"
                  >
                    {SIGNUP_ROLES.map((item) => {
                      const Icon = item.icon;
                      const active = role === item.role;
                      return (
                        <button
                          key={item.role}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setRole(item.role)}
                          className={`min-h-[74px] p-3 rounded-xl border text-left transition-all duration-200 ${
                            active
                              ? "border-[#1B4332] bg-[#E3F1E6] ring-1 ring-[#1B4332]/30 shadow-xs"
                              : "border-[#1B4332]/15 bg-white/80 hover:bg-[#E3F1E6]/45"
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <Icon className="w-4 h-4 text-[#1B4332] shrink-0" />
                            <span className="font-semibold text-sm text-[#1B2A20]">
                              {t(item.titleKey)}
                            </span>
                          </div>
                          <p className="text-xs text-[#4A5A4F] leading-snug">
                            {t(item.descKey)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Continue with Google at the top */}
              {mode !== "forgot" && (
                <>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGoogleSignIn}
                    className="
                      w-full min-h-[50px] px-4 rounded-xl
                      border border-[#1B4332]/25 bg-white hover:bg-[#E3F1E6]/70
                      disabled:opacity-60 text-[#1B2A20] font-semibold text-base
                      flex items-center justify-center gap-3
                      shadow-xs transition-all duration-200 hover:-translate-y-0.5
                      focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332]
                    "
                  >
                    <GoogleMark />
                    <span>{t("auth.continueGoogle")}</span>
                  </button>

                  <div className="my-5 flex items-center gap-3 text-xs text-[#4A5A4F]">
                    <div className="flex-1 h-px bg-[#1B4332]/15" />
                    <span>{t("auth.orEmail")}</span>
                    <div className="flex-1 h-px bg-[#1B4332]/15" />
                  </div>
                </>
              )}

              {/* Email / Password form */}
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === "register" && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="block text-sm font-medium text-[#1B2A20] mb-1.5"
                      >
                        {t("auth.fullName")}
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Rajesh Deshmukh"
                        className="w-full h-11 px-4 rounded-xl bg-white border border-[#1B4332]/20 text-base focus:outline-none focus:ring-2 focus:ring-[#1B4332]/30"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="auth-state"
                          className="block text-sm font-medium text-[#1B2A20] mb-1.5"
                        >
                          {t("auth.stateRegion")}
                        </label>
                        <select
                          id="auth-state"
                          value={stateRegion}
                          onChange={(e) => setStateRegion(e.target.value)}
                          className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1B4332]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4332]/30"
                        >
                          <option value="">{t("auth.selectState")}</option>
                          {INDIAN_STATES.filter((s) => s !== "All India").map(
                            (s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="auth-district"
                          className="block text-sm font-medium text-[#1B2A20] mb-1.5"
                        >
                          {t("auth.districtOptional")}
                        </label>
                        <input
                          id="auth-district"
                          type="text"
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                          placeholder="e.g. Nashik, Ludhiana"
                          className="w-full h-11 px-4 rounded-xl bg-white border border-[#1B4332]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4332]/30"
                        />
                      </div>
                    </div>
                  </>
                )}

                {mode !== "reset" && (
                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-sm font-medium text-[#1B2A20] mb-1.5"
                    >
                      {t("auth.emailAddress")}
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full h-11 px-4 rounded-xl bg-white border border-[#1B4332]/20 text-base focus:outline-none focus:ring-2 focus:ring-[#1B4332]/30"
                    />
                  </div>
                )}

                {mode !== "forgot" && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="block text-sm font-medium text-[#1B2A20]"
                      >
                        {mode === "reset" ? "New password" : t("auth.password")}
                      </label>
                      {mode === "login" && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode("forgot");
                            setError("");
                            setInfoMessage("");
                          }}
                          className="text-xs font-semibold text-[#1B4332] hover:underline"
                        >
                          {t("auth.forgotPassword")}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full h-11 pl-4 pr-12 rounded-xl bg-white border border-[#1B4332]/20 text-base focus:outline-none focus:ring-2 focus:ring-[#1B4332]/30"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="min-h-[44px] min-w-[44px] absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-[#4A5A4F] hover:text-[#1B2A20]"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {(mode === "register" || mode === "reset") && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-sm font-medium text-[#1B2A20] mb-1.5"
                    >
                      {mode === "reset" ? "Confirm new password" : t("auth.confirmPassword")}
                    </label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full h-11 px-4 rounded-xl bg-white border border-[#1B4332]/20 text-base focus:outline-none focus:ring-2 focus:ring-[#1B4332]/30"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="
                    w-full min-h-[48px] mt-1 rounded-xl
                    bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60
                    text-white font-semibold text-base
                    flex items-center justify-center gap-2
                    shadow-sm transition-all duration-200 hover:-translate-y-0.5
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332]
                  "
                >
                  {mode === "login" ? (
                    <>
                      <LogIn className="w-5 h-5" />
                      <span>
                        {loading ? t("auth.loggingIn") : t("landing.login")}
                      </span>
                    </>
                  ) : mode === "register" ? (
                    <>
                      <UserPlus className="w-5 h-5" />
                      <span>
                        {loading
                          ? t("auth.creatingAccount")
                          : t("auth.createAccount")}
                      </span>
                    </>
                  ) : mode === "reset" ? (
                    <span>
                      {loading ? "Resetting password…" : "Set new password"}
                    </span>
                  ) : (
                    <span>
                      {loading
                        ? t("auth.sendingLink")
                        : t("auth.sendResetLink")}
                    </span>
                  )}
                </button>
              </form>
            </div>

            {/* Bottom mode switch link */}
            <div className="mt-6 pt-4 border-t border-[#1B4332]/10 text-center">
              {mode === "login" ? (
                <p className="text-sm text-[#4A5A4F]">
                  {t("auth.noAccountYet")}{" "}
                  <button
                    type="button"
                    onClick={() => switchMode("register")}
                    className="font-semibold text-[#1B4332] hover:underline"
                  >
                    {t("auth.registerForFree")}
                  </button>
                </p>
              ) : mode === "register" ? (
                <p className="text-sm text-[#4A5A4F]">
                  {t("auth.alreadyHaveAccount")}{" "}
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className="font-semibold text-[#1B4332] hover:underline"
                  >
                    {t("landing.login")}
                  </button>
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="text-sm font-semibold text-[#1B4332] hover:underline"
                >
                  {t("auth.backToLogin")}
                </button>
              )}
            </div>
          </div>

          {/* ── Right Side: Friendly Farmer Mascot & Tagline (md: screens) ── */}
          <div
            className="
              hidden md:flex md:col-span-5
              rounded-2xl bg-[#E3F1E6]/90 border border-[#1B4332]/12
              p-6 flex-col items-center justify-center text-center gap-6
              relative overflow-hidden
            "
          >
            <div className="relative w-56 h-56 rounded-3xl overflow-hidden shadow-[0_14px_34px_rgba(27,67,50,0.14)] border-2 border-white/85 bg-[#E3F1E6] animate-float">
              <img
                src={farmerMascot}
                alt={t("auth.mascotTagline")}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-2 max-w-xs">
              <p className="font-display font-bold text-xl text-[#1B4332] leading-snug">
                {t("auth.mascotTagline")}
              </p>
              <p className="text-sm text-[#4A5A4F] leading-relaxed">
                {t("auth.mascotDesc")}
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
