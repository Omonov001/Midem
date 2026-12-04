/* eslint-disable react/no-unescaped-entities */
/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */

"use client";

import { useEffect, useState } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import {
  Gamepad2,
  Newspaper,
  MessageSquare,
  Star,
  ArrowUpRight,
  Wallet,
  X,
  CreditCard,
  Clock,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Eye,
  Lock,
  Coins,
} from "lucide-react";

import { cn } from "@/lib/utils";

// ======================================================
// TYPES
// ======================================================

type GameItem = {
  _id: string;
  title: string;
  icon: string | null;
  status: string;
  visibility: string;
  priceType: string;
  price: number;
  createdAt: string;
};

type NewsItem = {
  _id: string;
  slug: string;
  title: string;
  icon: string | null;
  status: string;
  visibility: string;
  createdAt: string;
};

// ======================================================
// CONSTANTS
// ======================================================

const PAYOUT_SHARE = 0.7;
const MIDEM_SHARE = 0.3;
const MIN_PAYOUT_COINS = 20_000;
const BALANCE_LOAD_DELAY = 1500;

const formatCoins = (coins: number) =>
  `${Math.floor(coins).toLocaleString("en-US")} MI Coins`;

// ======================================================
// COMPONENT
// ======================================================

export default function DeveloperDashboard() {
  const { user: clerkUser, isLoaded } = useUser();
  const { isLoaded: authLoaded, isSignedIn } = useAuth();

  // ====================================================
  // BALANCE
  // ====================================================

  const [availableBalance, setAvailableBalance] = useState<number | null>(null);
  const [loadingBalance, setLoadingBalance] = useState(true);

  // ====================================================
  // DEVELOPER DATA
  // ====================================================

  const [gamesCount, setGamesCount] = useState<number | null>(null);
  const [newsCount, setNewsCount] = useState<number | null>(null);

  const [latestGames, setLatestGames] = useState<GameItem[]>([]);
  const [latestNews, setLatestNews] = useState<NewsItem[]>([]);

  const [loadingDeveloper, setLoadingDeveloper] = useState(true);

  // ====================================================
  // PAYOUT MODAL
  // ====================================================

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [cardNumber, setCardNumber] = useState("");
  const [cardholderName, setCardholderName] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [country, setCountry] = useState("Uzbekistan");

  const [payoutCoins, setPayoutCoins] = useState("");

  const [submitting, setSubmitting] = useState(false);

  // ====================================================
  // FEEDBACK
  // ====================================================

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // ====================================================
  // PAYOUT CALCULATIONS
  // ====================================================

  const selectedPayoutCoins = Number(payoutCoins);

  const validPayoutAmount =
    Number.isSafeInteger(selectedPayoutCoins) &&
    selectedPayoutCoins >= MIN_PAYOUT_COINS &&
    selectedPayoutCoins <= (availableBalance ?? 0);

  const developerPayoutCoins = validPayoutAmount
    ? Math.floor(selectedPayoutCoins * PAYOUT_SHARE)
    : 0;

  const midemPayoutCoins = validPayoutAmount
    ? selectedPayoutCoins - developerPayoutCoins
    : 0;

  // 100 MI Coins = $0.50
  const estimatedPayoutUSD = Number((developerPayoutCoins / 200).toFixed(2));

  const remainingBalance = Math.max(
    0,
    (availableBalance ?? 0) - (validPayoutAmount ? selectedPayoutCoins : 0),
  );

  // ====================================================
  // LOAD BALANCE
  // ====================================================

  const loadBalance = async () => {
    if (!clerkUser) return;

    try {
      setLoadingBalance(true);

      const response = await fetch(`/api/users/${clerkUser.id}`, {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);

        throw new Error(
          errorData?.error || `Balance API error: ${response.status}`,
        );
      }

      const data = await response.json();

      setAvailableBalance(Number(data.miCredits ?? 0));
    } catch (error) {
      console.error("Balance load error:", error);
      setAvailableBalance(0);
    } finally {
      setLoadingBalance(false);
    }
  };

  // ====================================================
  // LOAD DEVELOPER DATA
  // ====================================================

  const loadDeveloperData = async () => {
    if (!clerkUser) return;

    try {
      setLoadingDeveloper(true);

      const response = await fetch(
        `/api/developer?developerId=${encodeURIComponent(clerkUser.id)}`,
        {
          method: "GET",
          cache: "no-store",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "Developer ma'lumotlarini olishda xatolik",
        );
      }

      setGamesCount(Number(data.gamesCount ?? 0));
      setNewsCount(Number(data.newsCount ?? 0));

      setLatestGames(Array.isArray(data.latestGames) ? data.latestGames : []);
      setLatestNews(Array.isArray(data.latestNews) ? data.latestNews : []);
    } catch (error) {
      console.error("Developer data load error:", error);

      setGamesCount(0);
      setNewsCount(0);
      setLatestGames([]);
      setLatestNews([]);
    } finally {
      setLoadingDeveloper(false);
    }
  };

  // ====================================================
  // INITIAL LOAD
  // ====================================================

  useEffect(() => {
    if (!isLoaded || !authLoaded || !isSignedIn || !clerkUser) {
      return;
    }

    setLoadingBalance(true);

    const timer = window.setTimeout(() => {
      loadBalance();
    }, BALANCE_LOAD_DELAY);

    return () => window.clearTimeout(timer);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, authLoaded, isSignedIn, clerkUser]);

  useEffect(() => {
    if (!isLoaded || !authLoaded || !isSignedIn || !clerkUser) {
      return;
    }

    const timer = window.setTimeout(() => {
      loadDeveloperData();
    }, BALANCE_LOAD_DELAY);

    return () => window.clearTimeout(timer);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, authLoaded, isSignedIn, clerkUser]);

  // ====================================================
  // CARD NUMBER FORMAT — 20 DIGITS
  // ====================================================

  const formatCardNumber = (value: string) => {
    const numbers = value.replace(/\D/g, "").slice(0, 20);
    return numbers.replace(/(.{4})/g, "$1 ").trim();
  };

  // ====================================================
  // EXPIRY FORMAT
  // ====================================================

  const formatExpiry = (value: string) => {
    const numbers = value.replace(/\D/g, "").slice(0, 4);

    if (numbers.length <= 2) return numbers;

    return `${numbers.slice(0, 2)}/${numbers.slice(2)}`;
  };

  // ====================================================
  // PAYOUT
  // ====================================================

  const handlePayout = async () => {
    if (!clerkUser || availableBalance === null) return;

    if (!validPayoutAmount) {
      setFeedback({
        type: "error",
        message: `Kamida ${MIN_PAYOUT_COINS.toLocaleString("en-US")} MI Coins tanlang va balansingizdan oshirmang.`,
      });
      return;
    }

    const cleanCardNumber = cardNumber.replace(/\D/g, "");

    if (cleanCardNumber.length !== 20) {
      setFeedback({
        type: "error",
        message: "20 xonali bank hisob raqamini to'liq kiriting.",
      });
      return;
    }

    if (!cardholderName.trim()) {
      setFeedback({
        type: "error",
        message: "Hisob egasining ismini kiriting.",
      });
      return;
    }

    const isUzbekistan =
      country.trim().toUpperCase() === "UZ" ||
      country.trim().toUpperCase() === "UZBEKISTAN";

    if (!isUzbekistan && !/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry)) {
      setFeedback({
        type: "error",
        message:
          "Xalqaro kartalar uchun amal qilish muddatini MM/YY formatida kiriting.",
      });
      return;
    }

    if (!country.trim()) {
      setFeedback({
        type: "error",
        message: "Davlat nomini kiriting.",
      });
      return;
    }

    try {
      setSubmitting(true);
      setFeedback(null);

      const response = await fetch("/api/payout/request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          miCoinsAmount: selectedPayoutCoins,
          cardNumber: cleanCardNumber,
          cardholderName: cardholderName.trim(),
          cardExpiry,
          country: country.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || data?.message || "Payout so'rovini yuborishda xatolik",
        );
      }

      setFeedback({
        type: "success",
        message: "Payout so'rovi muvaffaqiyatli yuborildi.",
      });

      setCardNumber("");
      setCardholderName("");
      setCardExpiry("");
      setPayoutCoins("");

      // Muhim: so'rov yuborilganda balans kamaytirilmaydi.

      window.setTimeout(() => {
        setIsModalOpen(false);
        setFeedback(null);
      }, 1800);
    } catch (error: any) {
      console.error("Payout error:", error);

      setFeedback({
        type: "error",
        message: error?.message || "Payout so'rovini yuborishda xatolik.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // ====================================================
  // STATUS LABEL
  // ====================================================

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "approved":
        return "Active";
      case "requested":
        return "Review";
      case "rejected":
        return "Rejected";
      default:
        return status;
    }
  };

  // ====================================================
  // STATUS CLASS
  // ====================================================

  const getStatusClass = (status: string) => {
    switch (status) {
      case "approved":
        return "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20";
      case "requested":
        return "bg-amber-500/10 text-amber-500 border border-amber-500/20";
      case "rejected":
        return "bg-red-500/10 text-red-500 border border-red-500/20";
      default:
        return "bg-slate-500/10 text-slate-500 border border-slate-500/20";
    }
  };

  // ====================================================
  // STATS
  // ====================================================

  const stats = [
    {
      label: "Jami O'yinlar",
      value: loadingDeveloper ? "..." : `${gamesCount ?? 0} ta`,
      change: "Siz yaratgan o'yinlar",
      icon: <Gamepad2 size={22} />,
      color: "from-blue-600 to-cyan-500",
      shadow: "shadow-blue-500/10",
      disabled: false,
    },
    {
      label: "Yangiliklar / Patchlar",
      value: loadingDeveloper ? "..." : `${newsCount ?? 0} ta`,
      change: "Siz yozgan yangiliklar",
      icon: <Newspaper size={22} />,
      color: "from-purple-600 to-indigo-500",
      shadow: "shadow-purple-500/10",
      disabled: false,
    },
    {
      label: "Yangi Izohlar",
      value: "Soon",
      change: "Tez orada",
      icon: <MessageSquare size={22} />,
      color: "from-emerald-600 to-teal-500",
      shadow: "shadow-emerald-500/10",
      disabled: true,
    },
    {
      label: "O'rtacha Reyting",
      value: "Soon",
      change: "Tez orada",
      icon: <Star size={22} />,
      color: "from-amber-500 to-orange-500",
      shadow: "shadow-amber-500/10",
      disabled: true,
    },
  ];

  // ====================================================
  // RENDER
  // ====================================================

  return (
    <div className="min-h-screen my-10 bg-slate-50 dark:bg-[#020617] text-slate-900 dark:text-white">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* HEADER */}

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight">
              Xush kelibsiz, {clerkUser?.firstName || "Developer"}!
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Loyihalaringiz va daromadlaringizni bir joydan boshqaring.
            </p>
          </div>

          <button
            onClick={() => {
              setFeedback(null);
              setPayoutCoins("");
              setIsModalOpen(true);
            }}
            disabled={
              loadingBalance ||
              availableBalance === null ||
              availableBalance < MIN_PAYOUT_COINS
            }
            className={cn(
              "flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all",
              availableBalance !== null && availableBalance >= MIN_PAYOUT_COINS
                ? "bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20 hover:-translate-y-0.5"
                : "bg-slate-200 dark:bg-white/5 text-slate-400 cursor-not-allowed",
            )}
          >
            <Wallet size={18} />
            Yechib olish
          </button>
        </div>

        {/* STATS */}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          {stats.map((stat, index) => (
            <div
              key={index}
              className={cn(
                "group relative p-5 sm:p-6 bg-white dark:bg-slate-900/50 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-white/5 shadow-sm transition-all duration-300 overflow-hidden",
                stat.shadow,
                stat.disabled
                  ? "opacity-40 grayscale cursor-not-allowed"
                  : "hover:shadow-xl hover:-translate-y-1",
              )}
            >
              <div
                className={cn(
                  "absolute -right-8 -top-8 w-28 h-28 rounded-full bg-gradient-to-br blur-2xl opacity-10",
                  stat.color,
                )}
              />

              <div className="relative">
                <div className="flex items-start justify-between">
                  <div
                    className={cn(
                      "w-11 h-11 rounded-xl bg-gradient-to-br flex items-center justify-center text-white shadow-lg",
                      stat.color,
                    )}
                  >
                    {stat.icon}
                  </div>

                  {stat.disabled ? (
                    <Lock size={16} className="text-slate-400" />
                  ) : (
                    <ArrowUpRight
                      size={18}
                      className="text-slate-300 dark:text-slate-600 group-hover:text-blue-500 transition-colors"
                    />
                  )}
                </div>

                <div className="mt-5">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {stat.label}
                  </p>

                  <h3 className="mt-1 text-2xl font-black tracking-tight">
                    {stat.value}
                  </h3>

                  <p className="mt-1 text-[11px] font-medium text-slate-400">
                    {stat.change}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* MI COINS INFORMATION */}

        <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-blue-300">
          <div className="flex items-start gap-3">
            <Coins size={20} className="shrink-0 mt-0.5" />

            <div className="text-xs sm:text-sm leading-relaxed">
              <p className="font-bold mb-1">MIDEM MI Coins Developer System</p>

              <p>
                100 MI Coins = $0.50 hisob-kitob qiymati. Payout vaqtida
                tanlangan MI Coins miqdorining 70% developerga, 30% MIDEMga
                ajratiladi. Har bir o'yin savdosidan 20% MIDEM komissiyasi
                olinadi va qolgan 80% developer balansiga qo'shiladi. Payout
                vaqtida developer balansining {Math.round(PAYOUT_SHARE * 100)}%
                qismi developerga to'lanadi, qolgan{" "}
                {Math.round(MIDEM_SHARE * 100)}% MIDEM ulushi hisoblanadi.
              </p>
            </div>
          </div>
        </div>

        {/* BANK FEE WARNING */}

        <div className="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300">
          <div className="flex items-start gap-3">
            <AlertCircle size={20} className="shrink-0 mt-0.5" />

            <div className="text-xs sm:text-sm leading-relaxed">
              <p className="font-bold mb-1">Payout haqida muhim eslatma</p>
              <p>
                Bank yoki to'lov xizmati pul o'tkazish jarayonida qo'shimcha
                komissiya ushlab qolishi mumkin. Shu sababli hisobingizga
                tushadigan yakuniy summa so'ralgan summadan farq qilishi mumkin.
              </p>
            </div>
          </div>
        </div>

        {/* BALANCE */}

        <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 rounded-2xl p-5 sm:p-6 lg:p-7 mb-6 text-white border border-white/5 shadow-xl">
          <div className="absolute -right-20 -top-20 w-64 h-64 rounded-full bg-blue-500/10 blur-3xl" />
          <div className="absolute -left-20 -bottom-20 w-64 h-64 rounded-full bg-purple-500/10 blur-3xl" />

          <div className="relative">
            <div className="flex items-center gap-2 text-slate-400 text-xs font-semibold">
              <Coins size={15} />
              MI Coins balansingiz
            </div>

            <div className="mt-2 text-3xl sm:text-4xl font-black">
              {loadingBalance || availableBalance === null
                ? "..."
                : formatCoins(availableBalance)}
            </div>

            <div className="mt-6 pt-5 border-t border-white/10">
              <p className="text-xs text-slate-400">Minimal payout</p>

              <p className="mt-1 font-bold text-white">
                {formatCoins(MIN_PAYOUT_COINS)}
              </p>
            </div>

            <div className="mt-4 flex items-center gap-2 text-slate-500 text-xs">
              {loadingBalance ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Balans yuklanmoqda...
                </>
              ) : availableBalance !== null &&
                availableBalance >= MIN_PAYOUT_COINS ? (
                <>
                  <CheckCircle2 size={15} className="text-emerald-400" />
                  Payout uchun minimal balans mavjud
                </>
              ) : (
                <>
                  <Clock size={15} />
                  Yana{" "}
                  {formatCoins(
                    Math.max(0, MIN_PAYOUT_COINS - (availableBalance ?? 0)),
                  )}{" "}
                  yig'ishingiz kerak
                </>
              )}
            </div>
          </div>
        </div>

        {/* GAMES + NEWS */}

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
          {/* YOUR GAMES */}

          <div className="bg-white dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-white/5 p-5 sm:p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-black">Sizning o'yinlaringiz</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Oxirgi joylangan o'yinlar
                </p>
              </div>

              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-500/10 text-blue-500 text-xs font-bold">
                <Gamepad2 size={14} />
                {loadingDeveloper ? "..." : (gamesCount ?? 0)}
              </div>
            </div>

            {loadingDeveloper ? (
              <div className="space-y-3">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-[72px] rounded-xl bg-slate-100 dark:bg-white/5 animate-pulse"
                  />
                ))}
              </div>
            ) : latestGames.length === 0 ? (
              <div className="py-12 text-center">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 dark:bg-white/5 flex items-center justify-center">
                  <Gamepad2
                    size={28}
                    className="text-slate-300 dark:text-slate-700"
                  />
                </div>

                <p className="mt-4 text-sm font-bold text-slate-400">
                  Hali o'yinlaringiz yo'q
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Birinchi o'yiningizni yarating.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {latestGames.map((game) => (
                  <div
                    key={game._id}
                    className="flex items-center justify-between gap-3 p-3 sm:p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-transparent hover:border-slate-200 dark:hover:border-white/10 transition-all"
                  >
                    <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                      {game.icon ? (
                        <img
                          src={game.icon}
                          alt={game.title}
                          className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-white/10"
                        />
                      ) : (
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center font-black text-white shrink-0">
                          {game.title.charAt(0).toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0">
                        <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                          {game.title}
                        </h4>

                        <div className="flex items-center gap-2 mt-1">
                          {game.visibility === "public" ? (
                            <span className="flex items-center gap-1 text-[10px] text-slate-500">
                              <Eye size={10} />
                              Public
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-[10px] text-slate-500">
                              <Lock size={10} />
                              Private
                            </span>
                          )}

                          <span className="text-slate-300 dark:text-slate-700">
                            •
                          </span>

                          <span className="text-[10px] text-slate-500">
                            {game.priceType === "paid"
                              ? `$${Number(game.price).toFixed(2)}`
                              : "Free"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "shrink-0 text-[9px] sm:text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider",
                        getStatusClass(game.status),
                      )}
                    >
                      {getStatusLabel(game.status)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* YOUR NEWS */}

          <div className="bg-white dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-white/5 p-5 sm:p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-black">Sizning yangiliklaringiz</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Oxirgi yozilgan yangiliklar
                </p>
              </div>

              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-purple-500/10 text-purple-500 text-xs font-bold">
                <Newspaper size={14} />
                {loadingDeveloper ? "..." : (newsCount ?? 0)}
              </div>
            </div>

            {loadingDeveloper ? (
              <div className="space-y-3">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-[72px] rounded-xl bg-slate-100 dark:bg-white/5 animate-pulse"
                  />
                ))}
              </div>
            ) : latestNews.length === 0 ? (
              <div className="py-12 text-center">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 dark:bg-white/5 flex items-center justify-center">
                  <Newspaper
                    size={28}
                    className="text-slate-300 dark:text-slate-700"
                  />
                </div>

                <p className="mt-4 text-sm font-bold text-slate-400">
                  Hali yangiliklaringiz yo'q
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Birinchi yangiligingizni yozing.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {latestNews.map((news) => (
                  <div
                    key={news._id}
                    className="flex items-center justify-between gap-3 p-3 sm:p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-transparent hover:border-slate-200 dark:hover:border-white/10 transition-all"
                  >
                    <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                      {news.icon ? (
                        <img
                          src={news.icon}
                          alt={news.title}
                          className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-white/10"
                        />
                      ) : (
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white shrink-0">
                          <Newspaper size={20} />
                        </div>
                      )}

                      <div className="min-w-0">
                        <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                          {news.title}
                        </h4>

                        <div className="flex items-center gap-2 mt-1">
                          {news.visibility === "public" ? (
                            <span className="flex items-center gap-1 text-[10px] text-slate-500">
                              <Eye size={10} />
                              Public
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-[10px] text-slate-500">
                              <Lock size={10} />
                              Private
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "shrink-0 text-[9px] sm:text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider",
                        getStatusClass(news.status),
                      )}
                    >
                      {getStatusLabel(news.status)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* COMMENTS */}

        <div className="relative overflow-hidden bg-white dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-white/5 p-5 sm:p-6 mb-6">
          <div className="absolute inset-0 backdrop-blur-[3px] bg-white/20 dark:bg-slate-950/20 z-10" />

          <div className="absolute inset-0 flex items-center justify-center z-20">
            <div className="px-5 py-3 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 shadow-xl backdrop-blur-md">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-blue-500" />
                <span className="text-sm font-black">Comments — Soon</span>
              </div>

              <p className="text-[10px] text-slate-400 mt-1 text-center">
                Hozircha comments bo'limi mavjud emas
              </p>
            </div>
          </div>

          <div className="opacity-30 pointer-events-none">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-black">Jonli sharhlar</h2>
                <p className="text-xs text-slate-400 mt-1">
                  O'yinlaringizga yozilgan izohlar
                </p>
              </div>

              <MessageSquare size={20} className="text-slate-400" />
            </div>

            <div className="space-y-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-16 rounded-xl bg-slate-100 dark:bg-white/5"
                />
              ))}
            </div>
          </div>
        </div>

        {/* RATING */}

        <div className="relative overflow-hidden bg-white dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-white/5 p-5 sm:p-6">
          <div className="absolute inset-0 backdrop-blur-[3px] bg-white/20 dark:bg-slate-950/20 z-10" />

          <div className="absolute inset-0 flex items-center justify-center z-20">
            <div className="px-5 py-3 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 shadow-xl backdrop-blur-md">
              <div className="flex items-center gap-2">
                <Star size={16} className="text-amber-500" />
                <span className="text-sm font-black">Rating — Soon</span>
              </div>

              <p className="text-[10px] text-slate-400 mt-1 text-center">
                Hozircha rating bo'limi mavjud emas
              </p>
            </div>
          </div>

          <div className="opacity-30 pointer-events-none">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center">
                <Star size={22} className="text-amber-500" />
              </div>

              <div>
                <p className="text-xs text-slate-400">O'rtacha reyting</p>
                <p className="text-2xl font-black">4.8</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* PAYOUT MODAL */}

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-sm sm:p-5">
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => {
              if (!submitting) {
                setIsModalOpen(false);
                setFeedback(null);
              }
            }}
            className="absolute inset-0 cursor-default"
          />

          <div className="relative z-10 flex max-h-[calc(100vh-24px)] max-h-[calc(100dvh-24px)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-slate-900 sm:rounded-3xl">
            {/* HEADER */}

            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 p-4 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/95 sm:p-5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                    <Wallet size={19} />
                  </div>

                  <h2 className="text-lg font-black tracking-tight">
                    MI Coins Payout
                  </h2>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  Mablag'ingizni chiqarish uchun payout so'rovi yuboring.
                </p>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  if (!submitting) {
                    setIsModalOpen(false);
                    setFeedback(null);
                  }
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition-all hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-slate-400"
              >
                <X size={18} />
              </button>
            </div>

            {/* SCROLLABLE BODY */}

            <div
              className="min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto overscroll-contain p-4 sm:p-5"
              style={{
                scrollbarWidth: "thin",
                scrollbarColor: "rgba(100,116,139,0.55) transparent",
              }}
            >
              {/* BALANCE */}

              <div className="rounded-2xl border border-blue-500/20 bg-gradient-to-br from-blue-500/10 to-indigo-500/5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Mavjud MI Coins
                  </span>

                  <span className="break-words text-right text-lg font-black text-blue-500">
                    {availableBalance === null
                      ? "..."
                      : formatCoins(availableBalance)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-blue-500/20 pt-3 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Payout taqsimoti:
                  </span>

                  <span className="font-bold text-blue-500">
                    70% developerga
                  </span>

                  <span className="text-slate-400">/</span>

                  <span className="font-bold text-slate-600 dark:text-slate-300">
                    30% MIDEMga
                  </span>
                </div>
              </div>

              {/* PAYOUT AMOUNT */}

              <div>
                <label className="mb-2 block text-xs font-bold">
                  Yechmoqchi bo'lgan MI Coins miqdori
                </label>

                <input
                  type="number"
                  min={MIN_PAYOUT_COINS}
                  max={availableBalance ?? 0}
                  step={1}
                  value={payoutCoins}
                  onChange={(event) => setPayoutCoins(event.target.value)}
                  placeholder="Masalan: 25000"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition-all focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-white/10 dark:bg-white/5"
                />

                <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
                  Minimum: {formatCoins(MIN_PAYOUT_COINS)}. Maksimum:{" "}
                  {formatCoins(availableBalance ?? 0)}
                </p>
              </div>

              {/* PAYOUT CALCULATION */}

              {validPayoutAmount && (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">Tanlangan miqdor</span>
                    <strong className="text-right">
                      {formatCoins(selectedPayoutCoins)}
                    </strong>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">
                      Developer ulushi (70%)
                    </span>
                    <strong className="text-right text-emerald-500">
                      {formatCoins(developerPayoutCoins)}
                    </strong>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">MIDEM ulushi (30%)</span>
                    <strong className="text-right">
                      {formatCoins(midemPayoutCoins)}
                    </strong>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-sm dark:border-white/10">
                    <span className="font-bold">Hisoblangan payout</span>
                    <strong className="text-lg text-blue-500">
                      ${estimatedPayoutUSD.toFixed(2)}
                    </strong>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">
                      Admin ayirgandan keyingi balans
                    </span>
                    <strong className="text-right">
                      {formatCoins(remainingBalance)}
                    </strong>
                  </div>
                </div>
              )}

              {/* BANK FEE WARNING */}

              <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-600 dark:text-amber-300">
                <div className="flex items-start gap-2">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <p>
                    Bank yoki to'lov xizmati qo'shimcha komissiya olishi mumkin.
                    Yakuniy tushadigan summa farq qilishi mumkin.
                  </p>
                </div>
              </div>

              {/* BANK ACCOUNT */}

              <div>
                <label className="mb-2 block text-xs font-bold">
                  Bank hisob raqami (20 xonali)
                </label>

                <div className="relative">
                  <CreditCard
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={24}
                    value={cardNumber}
                    onChange={(event) =>
                      setCardNumber(formatCardNumber(event.target.value))
                    }
                    placeholder="0000 0000 0000 0000 0000"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm outline-none transition-all focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-white/10 dark:bg-white/5"
                  />
                </div>

                <p className="mt-2 text-[10px] text-slate-400">
                  {cardNumber.replace(/\D/g, "").length}/20 raqam
                </p>
              </div>

              {/* ACCOUNT HOLDER */}

              <div>
                <label className="mb-2 block text-xs font-bold">
                  Hisob egasi
                </label>

                <input
                  type="text"
                  autoComplete="off"
                  value={cardholderName}
                  onChange={(event) => setCardholderName(event.target.value)}
                  placeholder="ACCOUNT HOLDER NAME"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition-all focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-white/10 dark:bg-white/5"
                />
              </div>

              {/* EXPIRY + COUNTRY */}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-bold">
                    Amal qilish muddati
                  </label>

                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={cardExpiry}
                    onChange={(event) =>
                      setCardExpiry(formatExpiry(event.target.value))
                    }
                    placeholder="MM/YY"
                    maxLength={5}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition-all focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-white/10 dark:bg-white/5"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold">
                    Country
                  </label>

                  <input
                    type="text"
                    value={country}
                    onChange={(event) => setCountry(event.target.value)}
                    placeholder="Uzbekistan"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition-all focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-white/10 dark:bg-white/5"
                  />
                </div>
              </div>

              {/* FEEDBACK */}

              {feedback && (
                <div
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3 text-xs font-semibold",
                    feedback.type === "success"
                      ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-500"
                      : "border-red-500/20 bg-red-500/10 text-red-500",
                  )}
                >
                  {feedback.type === "success" ? (
                    <CheckCircle2 size={17} className="shrink-0" />
                  ) : (
                    <AlertCircle size={17} className="shrink-0" />
                  )}

                  <span className="min-w-0 break-words">
                    {feedback.message}
                  </span>
                </div>
              )}

              {/* SUBMIT */}

              <button
                type="button"
                onClick={handlePayout}
                disabled={
                  submitting ||
                  loadingBalance ||
                  availableBalance === null ||
                  !validPayoutAmount
                }
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition-all hover:bg-blue-700 hover:shadow-blue-600/30 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Yuborilmoqda...
                  </>
                ) : (
                  <>
                    <Wallet size={17} />
                    Payout so'rovini yuborish
                  </>
                )}
              </button>

              <p className="pb-1 text-center text-[10px] leading-relaxed text-slate-400">
                So'rov yuborilganda MI Coins balansingiz o'zgarmaydi.
                So'rovingiz admin tomonidan tekshiriladi. Tasdiqlangandan keyin
                balans qo'lda yangilanadi.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
