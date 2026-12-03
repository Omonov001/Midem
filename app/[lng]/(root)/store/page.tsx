/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/immutability */
/* eslint-disable react/no-unescaped-entities */
"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import {
  Coins,
  ShoppingBag,
  ShieldCheck,
  Sparkles,
  Wallet,
  Send,
  CreditCard,
  ArrowRight,
  Gem,
  Zap,
  Package,
  Clock,
  CheckCircle2,
  RefreshCw,
  LockKeyhole,
  CircleCheck,
} from "lucide-react";

type CoinOption = {
  id: string;
  credits: number;
  price: number;
  currency: "USD";
};

const comingSoonItems = [
  {
    id: "starter",
    name: "Boshlang‘ich",
    description: "MIDEM bilan tanishishni boshlang",
    icon: Coins,
    label: "STARTER",
  },
  {
    id: "standard",
    name: "Standart",
    description: "Kundalik xaridlar uchun",
    icon: Package,
    label: "STANDARD",
    popular: true,
  },
  {
    id: "premium",
    name: "Premium",
    description: "Ko‘proq imkoniyatlardan foydalaning",
    icon: Gem,
    label: "PREMIUM",
  },
];

export default function StorePage() {
  const { user, isLoaded } = useUser();

  const [balance, setBalance] = useState(0);
  const [balanceLoading, setBalanceLoading] = useState(true);

  const [coins, setCoins] = useState<CoinOption[]>([]);
  const [coinsLoading, setCoinsLoading] = useState(true);
  const [coinsError, setCoinsError] = useState("");

  const [selectedCoinId, setSelectedCoinId] = useState("");
  const [requestLoading, setRequestLoading] = useState(false);
  const [requestError, setRequestError] = useState("");

  // MI Coins paketlarini olish
  useEffect(() => {
    const controller = new AbortController();

    async function fetchCoins() {
      try {
        setCoinsLoading(true);
        setCoinsError("");

        const response = await fetch("/api/store/credit-packages", {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("MI Coins ma'lumotlarini olishda xatolik");
        }

        const data = await response.json();

        if (!data.success || !Array.isArray(data.coins)) {
          throw new Error("API javobi noto‘g‘ri");
        }

        setCoins(data.coins);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;

        console.error("MI Coins API error:", error);
        setCoinsError("MI Coins ma'lumotlarini yuklab bo‘lmadi.");
      } finally {
        if (!controller.signal.aborted) {
          setCoinsLoading(false);
        }
      }
    }

    fetchCoins();

    return () => controller.abort();
  }, []);

  // Foydalanuvchi balansini olish
  useEffect(() => {
    if (!isLoaded) return;

    if (!user?.id) {
      setBalanceLoading(false);
      setBalance(0);
      return;
    }

    const controller = new AbortController();

    async function fetchBalance() {
      try {
        setBalanceLoading(true);

        const currentUserId = user?.id;

        if (!currentUserId) {
          setBalanceLoading(false);
          return;
        }

        const response = await fetch(`/api/users/${currentUserId}`, {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Balansni olishda xatolik");
        }

        const data = await response.json();

        if (!controller.signal.aborted) {
          setBalance(Number(data.miCredits ?? 0));
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;

        console.error("Balance error:", error);
      } finally {
        if (!controller.signal.aborted) {
          setBalanceLoading(false);
        }
      }
    }

    fetchBalance();

    return () => controller.abort();
  }, [isLoaded, user?.id]);

  const formatPrice = (price: number, currency: string) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(price);

  const selectedCoin = coins.find((coin) => coin.id === selectedCoinId);

  // Telegram orqali xarid so‘rovi
  const handlePurchaseRequest = async () => {
    if (!isLoaded) return;

    if (!user) {
      setRequestError("Xarid qilish uchun avval tizimga kiring.");
      return;
    }

    if (!selectedCoin) {
      setRequestError("Avval MI Coins miqdorini tanlang.");
      return;
    }

    try {
      setRequestLoading(true);
      setRequestError("");

      const response = await fetch("/api/store/purchase", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          packageId: selectedCoin.id,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.telegramUrl) {
        throw new Error(data.error || "So‘rov yuborishda xatolik yuz berdi.");
      }

      window.location.href = data.telegramUrl;
    } catch (error) {
      console.error("Purchase request error:", error);

      setRequestError(
        error instanceof Error
          ? error.message
          : "Kutilmagan xatolik yuz berdi.",
      );
    } finally {
      setRequestLoading(false);
    }
  };

  const surface =
    "border border-slate-200/80 bg-white dark:border-white/[0.08] dark:bg-[#101827]";

  const mutedText = "text-slate-500 dark:text-slate-400";

  return (
    <main className="min-h-screen text-slate-900 dark:text-white">
      <div className="mx-auto max-w-[1400px] px-4 py-7 sm:px-7 sm:py-10 lg:px-10">
        {/* HEADER */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-400">
            <span>MIDEM</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="font-black text-blue-500">STORE</span>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-1.5 text-[11px] font-bold text-emerald-500">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Rasmiy MIDEM do‘koni
          </div>
        </div>

        {/* HERO */}
        <section
          className={`${surface} relative overflow-hidden rounded-[28px] p-6 sm:p-9 lg:p-11`}
        >
          <div className="grid gap-9 lg:grid-cols-[1fr_360px] lg:items-center">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-lg border border-blue-500/15 bg-blue-500/[0.06] px-3 py-2 text-[11px] font-black uppercase tracking-[0.16em] text-blue-500">
                <Sparkles className="size-4" />
                MIDEM Digital Store
              </div>

              <h1 className="max-w-2xl text-3xl font-black leading-[1.12] tracking-tight sm:text-4xl lg:text-[52px]">
                O‘yin dunyongiz uchun
                <span className="mt-1 block text-blue-500">
                  yangi imkoniyatlar.
                </span>
              </h1>

              <p
                className={`mt-5 max-w-xl text-sm leading-7 sm:text-base ${mutedText}`}
              >
                MI Coins xarid qiling va MIDEM ekotizimidagi raqamli
                mahsulotlardan foydalaning. Barcha xaridlaringiz bitta joyda.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href="#credits"
                  className="group inline-flex h-12 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white transition-colors hover:bg-blue-500"
                >
                  MI Coins xarid qilish
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </a>

                <div className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-500 dark:border-white/10 dark:text-slate-300">
                  <ShieldCheck className="size-4 text-emerald-500" />
                  Xavfsiz xarid
                </div>
              </div>
            </div>

            {/* BALANCE CARD */}
            <div className="rounded-[22px] border border-blue-500/15 bg-blue-500/[0.035] p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                    Hisobingiz
                  </p>
                  <h2 className="mt-1 text-sm font-bold">MI Coins balansi</h2>
                </div>

                <div className="flex size-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                  <Wallet className="size-5" />
                </div>
              </div>

              <div className="mt-7 flex items-center gap-4">
                <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-amber-400/10 text-amber-500">
                  <Coins className="size-7" />
                </div>

                <div className="min-w-0">
                  <p className="text-3xl font-black tracking-tight tabular-nums sm:text-4xl">
                    {balanceLoading ? "..." : balance.toLocaleString("en-US")}
                  </p>
                  <p className="mt-1 text-[11px] font-black tracking-[0.18em] text-blue-500">
                    MI COINS
                  </p>
                </div>
              </div>

              <div className="mt-7 flex items-center gap-2 border-t border-slate-200 pt-4 text-xs text-slate-400 dark:border-white/10">
                <LockKeyhole className="size-3.5 text-emerald-500" />
                Balans server orqali boshqariladi
              </div>
            </div>
          </div>
        </section>

        {/* COMING SOON */}
        <section className="mt-14 sm:mt-16">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.17em] text-blue-500">
              <ShoppingBag className="size-4" />
              MIDEM Store
            </div>

            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
              Raqamli mahsulotlar
            </h2>

            <p className={`text-sm ${mutedText}`}>
              Do‘konning yangi imkoniyatlari ustida ishlayapmiz.
            </p>
          </div>

          <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {comingSoonItems.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.id}
                  className={`${surface} group relative overflow-hidden rounded-[22px] p-5 transition-colors hover:border-blue-500/30 sm:p-6`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex size-12 items-center justify-center rounded-xl bg-blue-500/[0.08] text-blue-500 transition-colors group-hover:bg-blue-500/15">
                      <Icon className="size-6" />
                    </div>

                    <span className="rounded-full border border-slate-200 px-3 py-1 text-[10px] font-black tracking-wider text-slate-400 dark:border-white/10">
                      {item.label}
                    </span>
                  </div>

                  <h3 className="mt-6 text-xl font-black">{item.name}</h3>

                  <p className={`mt-2 text-sm ${mutedText}`}>
                    {item.description}
                  </p>

                  <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-white/10">
                    <span className="text-xs font-bold text-blue-500">
                      Tez orada
                    </span>

                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                      <Clock className="size-3.5" />
                      Rejalashtirilgan
                    </span>
                  </div>

                  {item.popular && (
                    <div className="absolute right-0 top-0 rounded-bl-xl bg-blue-600 px-3 py-1 text-[9px] font-black tracking-wider text-white">
                      POPULAR
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* MI COINS */}
        <section id="credits" className="mt-16 scroll-mt-8 sm:mt-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-[0.17em] text-blue-500">
                <Coins className="size-4" />
                MIDEM Currency
              </div>

              <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
                MI Coins paketlari
              </h2>

              <p className={`mt-3 text-sm ${mutedText}`}>
                Kerakli paketni tanlang va xaridni davom ettiring.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400">
              <Zap className="size-4 text-blue-500" />
              MIDEM raqamli valyutasi
            </div>
          </div>

          {/* LOADING */}
          {coinsLoading && (
            <div
              className={`${surface} mt-7 flex min-h-48 items-center justify-center rounded-[22px]`}
            >
              <div className="flex items-center gap-3 text-sm font-semibold text-slate-400">
                <RefreshCw className="size-5 animate-spin text-blue-500" />
                MI Coins yuklanmoqda...
              </div>
            </div>
          )}

          {/* ERROR */}
          {!coinsLoading && coinsError && (
            <div className="mt-7 rounded-[22px] border border-red-500/20 bg-red-500/[0.04] p-8 text-center">
              <p className="font-bold text-red-500">{coinsError}</p>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-500"
              >
                <RefreshCw className="size-4" />
                Qayta yuklash
              </button>
            </div>
          )}

          {/* EMPTY */}
          {!coinsLoading && !coinsError && coins.length === 0 && (
            <div className={`${surface} mt-7 rounded-[22px] p-10 text-center`}>
              <Coins className="mx-auto size-10 text-slate-400" />
              <p className="mt-4 font-bold">Hozircha MI Coins mavjud emas.</p>
              <p className={`mt-2 text-sm ${mutedText}`}>
                Keyinroq yana tekshirib ko‘ring.
              </p>
            </div>
          )}

          {/* PACKAGES */}
          {!coinsLoading && !coinsError && coins.length > 0 && (
            <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {coins.map((coin) => {
                const isSelected = selectedCoinId === coin.id;

                return (
                  <button
                    key={coin.id}
                    type="button"
                    onClick={() => {
                      setSelectedCoinId(coin.id);
                      setRequestError("");
                    }}
                    aria-pressed={isSelected}
                    className={`group relative overflow-hidden rounded-[22px] border p-5 text-left transition-colors duration-200 sm:p-6 ${
                      isSelected
                        ? "border-blue-500 bg-blue-500/[0.045] ring-1 ring-blue-500/30"
                        : "border-slate-200 bg-white hover:border-blue-400/50 dark:border-white/[0.08] dark:bg-[#101827]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex size-12 items-center justify-center rounded-xl bg-amber-400/10 text-amber-500">
                        <Coins className="size-6" />
                      </div>

                      {isSelected ? (
                        <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-black text-emerald-500">
                          <CheckCircle2 className="size-3.5" />
                          TANLANDI
                        </span>
                      ) : (
                        <span className="rounded-full border border-blue-500/15 bg-blue-500/[0.05] px-2.5 py-1 text-[10px] font-black tracking-wider text-blue-500">
                          MI COINS
                        </span>
                      )}
                    </div>

                    <div className="mt-7">
                      <p className="text-3xl font-black tracking-tight tabular-nums">
                        {coin.credits.toLocaleString("en-US")}
                      </p>

                      <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                        MI Coins
                      </p>
                    </div>

                    <div className="mt-6 flex items-end justify-between border-t border-slate-200 pt-4 dark:border-white/10">
                      <div>
                        <p className="text-xs text-slate-400">Paket narxi</p>
                        <p className="mt-1 text-2xl font-black text-blue-500">
                          {formatPrice(coin.price, coin.currency)}
                        </p>
                      </div>

                      <div
                        className={`flex size-9 items-center justify-center rounded-xl transition-colors ${
                          isSelected
                            ? "bg-blue-600 text-white"
                            : "bg-blue-500/10 text-blue-500 group-hover:bg-blue-600 group-hover:text-white"
                        }`}
                      >
                        <ArrowRight className="size-4" />
                      </div>
                    </div>

                    <p
                      className={`mt-5 text-xs font-semibold ${
                        isSelected ? "text-emerald-500" : "text-slate-400"
                      }`}
                    >
                      {isSelected
                        ? "Xarid uchun tanlandi"
                        : "Tanlash uchun bosing"}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {/* SELECTED PACKAGE SUMMARY */}
          {selectedCoin && (
            <div className="mt-5 flex flex-col justify-between gap-4 rounded-[20px] border border-blue-500/20 bg-blue-500/[0.035] p-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                  <CheckCircle2 className="size-5" />
                </div>

                <div>
                  <p className="text-sm font-bold">Tanlangan paket</p>
                  <p className={`mt-1 text-xs ${mutedText}`}>
                    {selectedCoin.credits.toLocaleString("en-US")} MI Coins
                    <span className="mx-2">·</span>
                    {formatPrice(selectedCoin.price, selectedCoin.currency)}
                  </p>
                </div>
              </div>

              <a
                href="#payment"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white transition-colors hover:bg-blue-500"
              >
                Davom etish
                <ArrowRight className="size-4" />
              </a>
            </div>
          )}
        </section>

        {/* PAYMENT METHODS */}
        <section id="payment" className="mt-16 scroll-mt-8 sm:mt-20">
          <div className="mb-7">
            <div className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-[0.17em] text-blue-500">
              <CreditCard className="size-4" />
              Payment
            </div>

            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
              To‘lov usullari
            </h2>

            <p className={`mt-3 text-sm ${mutedText}`}>
              MI Coins xaridi uchun mavjud va rejalashtirilgan usullar.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* TELEGRAM */}
            <div className={`${surface} rounded-[22px] p-5 sm:p-7`}>
              <div className="flex items-center justify-between">
                <div className="flex size-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                  <Send className="size-6" />
                </div>

                <span className="rounded-full border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-500">
                  Asosiy usul
                </span>
              </div>

              <h3 className="mt-6 text-xl font-black sm:text-2xl">
                Telegram orqali
              </h3>

              <p className={`mt-2 max-w-md text-sm leading-6 ${mutedText}`}>
                Xarid so‘rovingiz Telegram bot orqali yuboriladi. Keyin admin
                siz bilan bog‘lanib, to‘lovni kelishib oladi.
              </p>

              <div
                className={`mt-5 flex items-center gap-2 text-xs font-semibold ${mutedText}`}
              >
                <ShieldCheck className="size-4 shrink-0 text-emerald-500" />
                To‘lov tasdiqlangandan keyin balans to‘ldiriladi
              </div>

              {requestError && (
                <p className="mt-4 rounded-xl border border-red-500/15 bg-red-500/[0.05] p-3 text-sm font-semibold text-red-500">
                  {requestError}
                </p>
              )}

              <button
                type="button"
                onClick={handlePurchaseRequest}
                disabled={requestLoading || !selectedCoin || !isLoaded}
                className="mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {requestLoading ? (
                  <>
                    <RefreshCw className="size-4 animate-spin" />
                    So‘rov yuborilmoqda...
                  </>
                ) : (
                  <>
                    Telegram orqali so‘rov yuborish
                    <Send className="size-4" />
                  </>
                )}
              </button>

              {!selectedCoin && (
                <p className="mt-3 text-center text-xs text-slate-400">
                  Davom etish uchun avval MI Coins paketini tanlang.
                </p>
              )}
            </div>

            {/* XSOLLA */}
            <div className={`${surface} rounded-[22px] p-5 sm:p-7`}>
              <div className="flex items-center justify-between">
                <div className="flex size-12 items-center justify-center rounded-xl bg-slate-500/10 text-slate-500">
                  <CreditCard className="size-6" />
                </div>

                <span className="rounded-full border border-amber-500/20 bg-amber-500/[0.06] px-3 py-1.5 text-[10px] font-black tracking-wider text-amber-500">
                  SOON
                </span>
              </div>

              <h3 className="mt-6 text-xl font-black sm:text-2xl">Xsolla</h3>

              <p className={`mt-2 max-w-md text-sm leading-6 ${mutedText}`}>
                Kelajakda bank kartalari va boshqa onlayn to‘lov usullari orqali
                xarid qilish imkoniyati qo‘shiladi.
              </p>

              <div
                className={`mt-5 flex items-center gap-2 text-xs font-semibold ${mutedText}`}
              >
                <Clock className="size-4" />
                Hozircha mavjud emas
              </div>

              <div className="mt-7 flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-400 dark:border-white/10">
                <LockKeyhole className="size-4" />
                Tez orada mavjud bo‘ladi
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className={`${surface} mt-16 rounded-[22px] p-5 sm:p-8`}>
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
              <Sparkles className="size-5" />
            </div>

            <div>
              <h2 className="text-lg font-black">Xarid jarayoni</h2>
              <p className={`mt-1 text-xs ${mutedText}`}>
                MI Coins qanday hisobingizga tushadi?
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              "MI Coins miqdorini tanlaysiz",
              "Telegram orqali so‘rov yuborasiz",
              "Admin to‘lovni tekshiradi",
              "MI Coins balansingizga tushadi",
            ].map((step, index) => (
              <div key={step} className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-xs font-black text-blue-500">
                  0{index + 1}
                </div>

                <div>
                  <p className="pt-1 text-sm font-semibold leading-6">{step}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {index === 3
                      ? "Yakuniy bosqich"
                      : "Keyingi bosqichga o‘ting"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* FOOTER */}
        <footer className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-200 py-7 text-center dark:border-white/10 sm:flex-row sm:text-left">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <CircleCheck className="size-4 text-emerald-500" />
            MIDEM — xavfsiz va ishonchli raqamli xaridlar
          </div>

          <p className="text-xs text-slate-400">MIDEM Store © 2026</p>
        </footer>
      </div>
    </main>
  );
}
