import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Droplets,
  FlaskConical,
  LocateFixed,
  MapPin,
  MessageSquare,
  RotateCcw,
  Sparkles,
  Sprout,
  Thermometer,
} from "lucide-react";
import {
  recommendCrops,
  type CropAdvisorResult,
  type RegionalSoilDefaults,
  type SoilTypeOption,
} from "../utils/cropAdvisor";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { usePageMeta } from "../utils/seo";

const SOIL_TYPES: SoilTypeOption[] = [
  "Alluvial",
  "Black Cotton",
  "Red Loam",
  "Sandy Loam",
  "Clay Loam",
];

const QUICK_LOCATIONS = [
  "Ludhiana",
  "Nashik",
  "Indore",
  "Jaipur",
  "Tumakuru",
];

interface LiveWeatherData {
  locationName: string;
  admin1: string;
  country: string;
  temperatureC: number;
  humidityPct: number;
  rainfallMm: number;
  weatherSummary: string;
  soilDefaults: RegionalSoilDefaults;
  source?: "openweather" | "open-meteo";
}

interface AiCropRecommendation {
  name: string;
  season: string;
  suitabilityScore: number;
  reason: string;
  sowingWindow: string;
  careTip: string;
}

interface AiCropPredictResponse {
  source: "gemini" | "deterministic";
  recommendations: AiCropRecommendation[];
  disclaimer: string;
}

export function CropAdvisorPage() {
  usePageMeta({
    title: "AI Crop Advisor & Soil Recommendations | BhoomiBandhu",
    description:
      "Get weather-aware and soil-matched crop recommendations tailored to your district, rainfall, and NPK profile.",
    canonicalPath: "/crop-advisor",
  });
  const { user, profile, getAuthHeaders } = useAuth();
  const { currentLanguage, t } = useLanguage();
  const initialPlace =
    profile?.district?.trim() || profile?.state?.trim() || "";

  const [locationQuery, setLocationQuery] = useState(initialPlace);
  const [showSoilOptions, setShowSoilOptions] = useState(false);
  const [customSoilTouched, setCustomSoilTouched] = useState(false);

  const [soilType, setSoilType] = useState<SoilTypeOption>("Alluvial");
  const [nitrogen, setNitrogen] = useState(85);
  const [phosphorus, setPhosphorus] = useState(48);
  const [potassium, setPotassium] = useState(40);
  const [ph, setPh] = useState(6.8);

  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [error, setError] = useState("");
  const [weather, setWeather] = useState<LiveWeatherData | null>(null);
  const [result, setResult] = useState<CropAdvisorResult | null>(null);
  const [aiPrediction, setAiPrediction] = useState<AiCropPredictResponse | null>(null);

  const requestAiPrediction = async (
    wx: LiveWeatherData,
    soil: {
      soilType: SoilTypeOption;
      nitrogen: number;
      phosphorus: number;
      potassium: number;
      ph: number;
    },
    fallback: CropAdvisorResult
  ) => {
    try {
      const authHeaders = await getAuthHeaders(true);
      const predRes = await fetch("/api/crop-advisor/predict", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({
          locationName: wx.locationName,
          admin1: wx.admin1,
          temperatureC: wx.temperatureC,
          humidityPct: wx.humidityPct,
          rainfallMm: wx.rainfallMm,
          weatherSummary: wx.weatherSummary,
          soilType: soil.soilType,
          nitrogen: soil.nitrogen,
          phosphorus: soil.phosphorus,
          potassium: soil.potassium,
          ph: soil.ph,
          language: currentLanguage.englishName,
        }),
      });
      if (predRes.ok) {
        const predData = (await predRes.json()) as AiCropPredictResponse;
        if (Array.isArray(predData.recommendations) && predData.recommendations.length > 0) {
          setAiPrediction(predData);
          return;
        }
      }
    } catch {
      // Fallback cleanly to deterministic crop recommendations
    }
    setAiPrediction({
      source: "deterministic",
      recommendations: [fallback.primary, ...fallback.alternatives].map((item) => ({
        name: item.crop.name,
        season: item.crop.season,
        suitabilityScore: item.matchScore,
        reason: `${item.crop.waterNote}. Matches ${soil.soilType} soil.`,
        sowingWindow: item.crop.season,
        careTip: item.crop.sowingTip,
      })),
      disclaimer: fallback.disclaimer,
    });
  };

  const fetchWeatherAndPredict = async (
    targetLocation: string,
    coords?: { lat: number; lon: number }
  ) => {
    const cleanLoc = targetLocation.trim();
    if (!coords && cleanLoc.length < 2) {
      setError("Please type your village, town, district, or 6-digit PIN code.");
      return;
    }

    setError("");
    setLoading(true);

    if (!user) {
      setError("Please sign in to your BhoomiBandhu account to consult the AI Crop Advisor.");
      setLoading(false);
      return;
    }

    try {
      const authHeaders = await getAuthHeaders(true);
      const weatherUrl = coords
        ? `/api/weather?lat=${encodeURIComponent(String(coords.lat))}&lon=${encodeURIComponent(String(coords.lon))}`
        : `/api/weather?location=${encodeURIComponent(cleanLoc)}`;
      const res = await fetch(weatherUrl, {
        headers: authHeaders,
      });
      const data = (await res.json()) as LiveWeatherData & { error?: string };

      if (!res.ok) {
        throw new Error(
          data.error || "Unable to fetch weather for that location."
        );
      }

      if (coords && data.locationName) {
        setLocationQuery(
          data.admin1 ? `${data.locationName}, ${data.admin1}` : data.locationName
        );
      }

      const activeSoilType = customSoilTouched
        ? soilType
        : data.soilDefaults.soilType;
      const activeN = customSoilTouched ? nitrogen : data.soilDefaults.nitrogen;
      const activeP = customSoilTouched
        ? phosphorus
        : data.soilDefaults.phosphorus;
      const activeK = customSoilTouched
        ? potassium
        : data.soilDefaults.potassium;
      const activePh = customSoilTouched ? ph : data.soilDefaults.ph;

      if (!customSoilTouched) {
        setSoilType(data.soilDefaults.soilType);
        setNitrogen(data.soilDefaults.nitrogen);
        setPhosphorus(data.soilDefaults.phosphorus);
        setPotassium(data.soilDefaults.potassium);
        setPh(data.soilDefaults.ph);
      }

      const recommendation = recommendCrops({
        soilType: activeSoilType,
        nitrogen: activeN,
        phosphorus: activeP,
        potassium: activeK,
        temperatureC: data.temperatureC,
        humidityPct: data.humidityPct,
        rainfallMm: data.rainfallMm,
        ph: activePh,
      });

      setWeather(data);
      setResult(recommendation);

      await requestAiPrediction(
        data,
        {
          soilType: activeSoilType,
          nitrogen: activeN,
          phosphorus: activeP,
          potassium: activeK,
          ph: activePh,
        },
        recommendation
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not fetch live weather right now."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleUseGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setError("GPS location is not supported in this browser. Please enter your village or PIN code.");
      return;
    }
    setError("");
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        fetchWeatherAndPredict("", {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
      },
      (geoErr) => {
        setGpsLoading(false);
        setError(
          geoErr.code === geoErr.PERMISSION_DENIED
            ? "Location permission denied. Please allow location access or type your village / 6-digit PIN code."
            : "Could not detect GPS location right now. Please enter your village or PIN code."
        );
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchWeatherAndPredict(locationQuery);
  };

  const handleReset = () => {
    setResult(null);
    setAiPrediction(null);
    setWeather(null);
    setError("");
  };

  const handleRecomputeWithSoil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weather) return;
    setLoading(true);
    const updated = recommendCrops({
      soilType,
      nitrogen,
      phosphorus,
      potassium,
      temperatureC: weather.temperatureC,
      humidityPct: weather.humidityPct,
      rainfallMm: weather.rainfallMm,
      ph,
    });
    setResult(updated);
    await requestAiPrediction(
      weather,
      { soilType, nitrogen, phosphorus, potassium, ph },
      updated
    );
    setLoading(false);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-[#EAF4EE] text-[#2D6A4F] flex items-center justify-center shrink-0">
          <FlaskConical className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-[#1B2A20]">
            {t("cropAdvisor.title")}
          </h1>
          <p className="text-sm text-[#4A5A4F]">
            {t("cropAdvisor.subtitle")}
          </p>
        </div>
      </div>

      {/* Location Search Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-5 md:p-6 space-y-4"
      >
        <div>
          <label
            htmlFor="ca-location"
            className="block font-display font-semibold text-base text-[#1B2A20] mb-1.5"
          >
            {t("cropAdvisor.locationLabel")}
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <MapPin className="w-5 h-5 text-[#2D6A4F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="ca-location"
                type="text"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                placeholder="Enter village, town, district, or 6-digit PIN (e.g. 141001)"
                className="w-full h-12 pl-11 pr-4 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-base text-[#1B2A20] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]/30"
              />
            </div>

            <button
              type="button"
              onClick={handleUseGps}
              disabled={loading || gpsLoading}
              className="min-h-[48px] px-4 rounded-xl border border-[#2D6A4F]/30 bg-[#EAF4EE] hover:bg-[#DDECE3] disabled:opacity-60 text-[#1B4332] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <LocateFixed className="w-4 h-4" />
              <span>{gpsLoading ? "Locating..." : "Use My GPS Location"}</span>
            </button>

            <button
              type="submit"
              disabled={loading}
              className="min-h-[48px] px-6 rounded-xl bg-[#E9A23B] hover:bg-[#DC9428] disabled:opacity-60 text-[#1B2A20] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Compass className="w-4 h-4" />
              <span>
                {loading
                  ? t("cropAdvisor.fetchingBtn")
                  : t("cropAdvisor.fetchBtn")}
              </span>
            </button>
          </div>
          <p className="text-xs text-[#4A5A4F] mt-1.5">
            Supports Indian villages, towns, districts, 6-digit PIN codes, or instant GPS detection.
          </p>
        </div>

        {/* Quick Location Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#4A5A4F]">
            {t("cropAdvisor.quickRegions")}
          </span>
          {QUICK_LOCATIONS.map((loc) => (
            <button
              key={loc}
              type="button"
              disabled={loading}
              onClick={() => {
                setLocationQuery(loc);
                fetchWeatherAndPredict(loc);
              }}
              className="min-h-[36px] px-3 rounded-xl bg-[#EAF4EE] text-[#2D6A4F] hover:bg-[#DDECE3] text-xs font-semibold transition-colors"
            >
              {loc}
            </button>
          ))}
        </div>

        {/* Optional Soil Overrides Toggle */}
        <div className="pt-2 border-t border-[#2D6A4F]/10">
          <button
            type="button"
            aria-expanded={showSoilOptions}
            onClick={() => setShowSoilOptions((prev) => !prev)}
            className="min-h-[40px] text-sm font-semibold text-[#2D6A4F] inline-flex items-center gap-1.5 hover:underline"
          >
            {showSoilOptions ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
            <span>{t("cropAdvisor.optionalSoil")}</span>
          </button>

          {showSoilOptions && (
            <div className="mt-4 space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ca-soil"
                    className="block text-sm font-medium text-[#1B2A20] mb-1"
                  >
                    Soil Type
                  </label>
                  <select
                    id="ca-soil"
                    value={soilType}
                    onChange={(e) => {
                      setCustomSoilTouched(true);
                      setSoilType(e.target.value as SoilTypeOption);
                    }}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm"
                  >
                    {SOIL_TYPES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <label
                      htmlFor="ca-ph"
                      className="font-medium text-[#1B2A20]"
                    >
                      Soil pH Level
                    </label>
                    <span className="font-semibold text-[#2D6A4F] tabular-nums">
                      {ph.toFixed(1)}
                    </span>
                  </div>
                  <input
                    id="ca-ph"
                    type="range"
                    min={4.5}
                    max={9.0}
                    step={0.1}
                    value={ph}
                    onChange={(e) => {
                      setCustomSoilTouched(true);
                      setPh(Number(e.target.value));
                    }}
                    className="w-full accent-[#2D6A4F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="ca-n"
                    className="block text-sm font-medium text-[#1B2A20] mb-1"
                  >
                    Nitrogen (N) kg/ha
                  </label>
                  <input
                    id="ca-n"
                    type="number"
                    min={0}
                    max={200}
                    value={nitrogen}
                    onChange={(e) => {
                      setCustomSoilTouched(true);
                      setNitrogen(Number(e.target.value));
                    }}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ca-p"
                    className="block text-sm font-medium text-[#1B2A20] mb-1"
                  >
                    Phosphorus (P) kg/ha
                  </label>
                  <input
                    id="ca-p"
                    type="number"
                    min={0}
                    max={150}
                    value={phosphorus}
                    onChange={(e) => {
                      setCustomSoilTouched(true);
                      setPhosphorus(Number(e.target.value));
                    }}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ca-k"
                    className="block text-sm font-medium text-[#1B2A20] mb-1"
                  >
                    Potassium (K) kg/ha
                  </label>
                  <input
                    id="ca-k"
                    type="number"
                    min={0}
                    max={150}
                    value={potassium}
                    onChange={(e) => {
                      setCustomSoilTouched(true);
                      setPotassium(Number(e.target.value));
                    }}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm tabular-nums"
                  />
                </div>
              </div>

              {weather && (
                <button
                  type="button"
                  onClick={handleRecomputeWithSoil}
                  className="min-h-[40px] px-4 rounded-xl border border-[#2D6A4F] text-[#2D6A4F] hover:bg-[#EAF4EE] text-xs font-semibold transition-colors"
                >
                  Update Prediction with Custom Soil Values
                </button>
              )}
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Live Weather + Crop Prediction Results */}
      {weather && result && (
        <div className="space-y-6">
          {/* Live Weather Snapshot */}
          <section
            aria-label="Live fetched weather"
            className="bg-[#EAF4EE] rounded-2xl border border-[#2D6A4F]/15 p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#1B2A20]">
                Live Weather for {weather.locationName}
                {weather.admin1 ? `, ${weather.admin1}` : ""}
              </p>
              <span className="text-xs font-medium text-[#2D6A4F]">
                {weather.weatherSummary} · {soilType} soil profile
                {weather.source === "openweather" ? " · OpenWeather" : ""}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="bg-white rounded-xl p-3 sm:p-3.5 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#4A5A4F]">
                  <Thermometer className="w-4 h-4 shrink-0 text-[#2D6A4F]" />
                  <span className="truncate">Temp</span>
                </div>
                <p className="text-base sm:text-xl font-display font-bold text-[#1B2A20] tabular-nums mt-1">
                  {weather.temperatureC} °C
                </p>
              </div>
              <div className="bg-white rounded-xl p-3 sm:p-3.5 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#4A5A4F]">
                  <Droplets className="w-4 h-4 shrink-0 text-[#2D6A4F]" />
                  <span className="truncate">Humidity</span>
                </div>
                <p className="text-base sm:text-xl font-display font-bold text-[#1B2A20] tabular-nums mt-1">
                  {weather.humidityPct}%
                </p>
              </div>
              <div className="bg-white rounded-xl p-3 sm:p-3.5 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#4A5A4F]">
                  <CloudRain className="w-4 h-4 shrink-0 text-[#2D6A4F]" />
                  <span className="truncate">30d Rain</span>
                </div>
                <p className="text-base sm:text-xl font-display font-bold text-[#1B2A20] tabular-nums mt-1">
                  {weather.rainfallMm} mm
                </p>
              </div>
            </div>
          </section>

          {/* Primary Crop Recommendation */}
          {aiPrediction && aiPrediction.recommendations.length > 0 ? (
            <>
              <div className="bg-white rounded-2xl border border-[#2D6A4F]/25 p-6 md:p-8 text-center space-y-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF4EE] text-[#1B4332] text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {aiPrediction.source === "gemini"
                      ? "AI-Powered Prediction (Gemini)"
                      : "Agronomy Soil-Weather Match"}
                  </span>
                </div>
                <div className="w-14 h-14 rounded-2xl bg-[#EAF4EE] text-[#2D6A4F] flex items-center justify-center mx-auto">
                  <Sprout className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#2D6A4F]">
                    {aiPrediction.recommendations[0].season} ·{" "}
                    <span className="tabular-nums">
                      {aiPrediction.recommendations[0].suitabilityScore}%
                    </span>{" "}
                    suitability · Window:{" "}
                    {aiPrediction.recommendations[0].sowingWindow}
                  </p>
                  <h2 className="text-2xl md:text-3xl font-display font-bold text-[#1B2A20] mt-1">
                    {aiPrediction.recommendations[0].name}
                  </h2>
                </div>

                <p className="text-sm text-[#1B2A20] max-w-xl mx-auto leading-relaxed">
                  {aiPrediction.recommendations[0].reason}
                </p>
                <div className="max-w-xl mx-auto rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/15 px-4 py-3 text-xs text-[#1B2A20]">
                  <span className="font-semibold text-[#2D6A4F]">Care &amp; Fertilizer Tip: </span>
                  {aiPrediction.recommendations[0].careTip}
                </div>

                <p className="text-xs text-[#4A5A4F] max-w-md mx-auto pt-2 border-t border-[#2D6A4F]/10">
                  {aiPrediction.disclaimer}
                </p>
              </div>

              {/* Secondary Crop Suggestions */}
              {aiPrediction.recommendations.length > 1 && (
                <div className="space-y-3">
                  <h3 className="font-display font-semibold text-base text-[#1B2A20]">
                    Other Suitable Crops for {weather.locationName}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {aiPrediction.recommendations.slice(1).map((rec) => (
                      <div
                        key={rec.name}
                        className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#2D6A4F] tabular-nums">
                            {rec.season} · {rec.suitabilityScore}% fit
                          </span>
                        </div>
                        <p className="font-display font-semibold text-base text-[#1B2A20]">
                          {rec.name}
                        </p>
                        <p className="text-[11px] font-medium text-[#2D6A4F] inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>{rec.sowingWindow}</span>
                        </p>
                        <p className="text-xs text-[#4A5A4F] leading-relaxed">
                          {rec.reason}
                        </p>
                        <p className="text-[11px] text-[#1B2A20] bg-[#FAF8F3] rounded-lg p-2">
                          <span className="font-semibold">Tip:</span> {rec.careTip}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="bg-white rounded-2xl border border-[#2D6A4F]/25 p-6 md:p-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-[#EAF4EE] text-[#2D6A4F] flex items-center justify-center mx-auto">
                  <Sprout className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#2D6A4F]">
                    {result.primary.suitabilityLabel} · {result.primary.crop.season} ·{" "}
                    <span className="tabular-nums">{result.primary.matchScore}%</span>{" "}
                    match
                  </p>
                  <h2 className="text-2xl md:text-3xl font-display font-bold text-[#1B2A20] mt-1">
                    {result.primary.crop.name}
                  </h2>
                </div>

                <p className="text-sm text-[#1B2A20] max-w-lg mx-auto leading-relaxed">
                  {result.primary.crop.waterNote}. {result.primary.crop.sowingTip}
                </p>

                <p className="text-xs text-[#4A5A4F] max-w-md mx-auto pt-2 border-t border-[#2D6A4F]/10">
                  {result.disclaimer}
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="font-display font-semibold text-base text-[#1B2A20]">
                  Other Suitable Crops for {weather.locationName}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {result.alternatives.map((alt) => (
                    <div
                      key={alt.crop.name}
                      className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-4 space-y-1"
                    >
                      <p className="text-xs font-semibold text-[#2D6A4F] tabular-nums">
                        {alt.crop.season} · {alt.matchScore}% fit
                      </p>
                      <p className="font-display font-semibold text-base text-[#1B2A20]">
                        {alt.crop.name}
                      </p>
                      <p className="text-xs text-[#4A5A4F]">{alt.crop.waterNote}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[48px] px-6 rounded-xl border border-[#2D6A4F] text-[#2D6A4F] hover:bg-[#EAF4EE] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t("cropAdvisor.checkAnother")}</span>
            </button>

            <Link
              to={`/chat?prompt=${encodeURIComponent(
                `Farm: ${weather.locationName}${
                  weather.admin1 ? `, ${weather.admin1}` : ""
                }, ${weather.temperatureC}°C, ${
                  weather.humidityPct
                }% RH, ${weather.rainfallMm}mm/mo rain, ${soilType} soil. Suggested crop: ${
                  result.primary.crop.name
                }. Give sowing steps and precautions.`
              )}`}
              className="flex-1 min-h-[48px] px-6 rounded-xl bg-[#E9A23B] hover:bg-[#DC9428] text-[#1B2A20] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{t("cropAdvisor.askAiAboutCrop")}</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
