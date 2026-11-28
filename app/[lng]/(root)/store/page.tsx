/* eslint-disable react/no-unescaped-entities */
/* eslint-disable react-hooks/set-state-in-effect */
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
    color: "from-blue-500/20 to-cyan-500/5",
  },
  {
    id: "standard",
    name: "Standart",
    description: "Kundalik xaridlar uchun",
    icon: Package,
    color: "from-indigo-500/20 to-blue-500/5",
    popular: true,
  },
  {
    id: "premium",
    name: "Premium",
    description: "Ko‘proq imkoniyatlardan foydalaning",
    icon: Gem,
    color: "from-purple-500/20 to-pink-500/5",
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

  // MI Coins ma'lumotlarini server API'dan olish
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
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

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
      return;
    }

    const controller = new AbortController();

    async function fetchBalance() {
      const currentUserId = user?.id;

      if (!currentUserId) {
        setBalanceLoading(false);
        return;
      }

      try {
        setBalanceLoading(true);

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
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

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

  const formatPrice = (price: number, currency: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(price);
  };

  // Tanlangan MI Coins
  const selectedCoin = coins.find((coin) => coin.id === selectedCoinId);

  // Telegram orqali xarid so‘rovi yuborish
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

  return (
    <main className="min-h-screen bg-[#f5f7fc] text-slate-900 dark:bg-[#080d18] dark:text-white">
      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-7 lg:px-10">
        {/* BREADCRUMB */}
        <div className="mb-7 flex items-center gap-2 text-sm text-slate-400">
          <span>MIDEM</span>
          <span>/</span>
          <span className="font-bold text-blue-500">STORE</span>
        </div>

        {/* HERO */}
        <section className="relative overflow-hidden rounded-[32px] bg-[#08152e] p-7 text-white shadow-2xl shadow-blue-950/10 sm:p-10 lg:p-14">
          <div className="pointer-events-none absolute -right-20 -top-40 size-[500px] rounded-full bg-blue-600/20 blur-[120px]" />
          <div className="pointer-events-none absolute -bottom-52 left-1/3 size-[450px] rounded-full bg-indigo-600/20 blur-[110px]" />

          <div className="relative grid gap-10 lg:grid-cols-[1fr_380px] lg:items-center">
            <div>
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-500/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-blue-300">
                <Sparkles className="size-4" />
                MIDEM Rasmiy do‘koni
              </div>

              <h1 className="max-w-2xl text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
                O‘yin dunyongni
                <span className="mt-2 block bg-gradient-to-r from-blue-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
                  yangi bosqichga olib chiq.
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-sm leading-7 text-slate-400 sm:text-base">
                MI Coins sotib oling va MIDEM ekotizimidagi raqamli
                mahsulotlardan foydalaning.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="#credits"
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 hover:bg-blue-500"
                >
                  MI Coins'ni ko‘rish
                  <ArrowRight className="size-4" />
                </a>

                <div className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-5 text-sm font-semibold text-slate-300">
                  <ShieldCheck className="size-4 text-emerald-400" />
                  Xavfsiz xarid
                </div>
              </div>
            </div>

            {/* BALANCE */}
            <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.07] p-6 backdrop-blur-xl sm:p-7">
              <div className="absolute -right-10 -top-10 size-40 rounded-full bg-blue-500/20 blur-3xl" />

              <div className="relative">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                    MI Coins balansingiz
                  </span>
                  <Wallet className="size-5 text-blue-300" />
                </div>

                <div className="mt-8 flex items-center gap-4">
                  <div className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-yellow-300 to-amber-500 shadow-lg shadow-amber-500/20">
                    <Coins className="size-8 text-amber-950" />
                  </div>

                  <div>
                    <p className="text-3xl font-black tabular-nums sm:text-4xl">
                      {balanceLoading ? "..." : balance.toLocaleString("en-US")}
                    </p>
                    <p className="mt-1 text-xs font-bold tracking-widest text-blue-300">
                      MI COINS
                    </p>
                  </div>
                </div>

                <div className="mt-8 flex items-center gap-2 border-t border-white/10 pt-5 text-xs text-slate-400">
                  <CheckCircle2 className="size-4 text-emerald-400" />
                  Balans server orqali boshqariladi
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* COMING SOON CARDS */}
        <section className="mt-16">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-blue-500">
              <ShoppingBag className="size-4" />
              MIDEM Store
            </div>

            <h2 className="text-3xl font-black tracking-tight sm:text-4xl">
              Raqamli mahsulotlar
            </h2>

            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              MIDEM do‘konining yangi imkoniyatlari tez orada.
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {comingSoonItems.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.id}
                  className="relative overflow-hidden rounded-[28px] border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-white/[0.025]"
                >
                  <div className="pointer-events-none select-none blur-[3px]">
                    <div
                      className={`absolute -right-12 -top-12 size-44 rounded-full bg-gradient-to-br ${item.color} blur-2xl`}
                    />

                    <div className="relative">
                      <div className="flex size-14 items-center justify-center rounded-2xl bg-blue-500/10">
                        <Icon className="size-7 text-blue-500" />
                      </div>

                      <h3 className="mt-7 text-2xl font-black">{item.name}</h3>

                      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                        {item.description}
                      </p>

                      <div className="mt-7 border-t border-slate-200 pt-5 dark:border-white/10">
                        <p className="text-sm font-bold text-blue-500">
                          Tez orada
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/30 backdrop-blur-[2px] dark:bg-[#080d18]/40">
                    <div className="rounded-2xl border border-blue-400/30 bg-[#08152e]/90 px-8 py-4 text-center shadow-2xl shadow-blue-950/30">
                      <span className="text-2xl font-black tracking-[0.25em] text-blue-300">
                        SOON
                      </span>
                      <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        Tez orada
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* MI COINS */}
        <section id="credits" className="mt-20 scroll-mt-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-blue-500">
                <Coins className="size-4" />
                MIDEM Currency
              </div>

              <h2 className="text-3xl font-black tracking-tight sm:text-4xl">
                MI Coins
              </h2>

              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                Kerakli MI Coins miqdorini tanlang.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <Zap className="size-4 text-blue-500" />
              MIDEM raqamli valyutasi
            </div>
          </div>

          {/* LOADING */}
          {coinsLoading && (
            <div className="mt-8 flex min-h-48 items-center justify-center rounded-[28px] border border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.025]">
              <div className="flex items-center gap-3 text-sm font-semibold text-slate-400">
                <RefreshCw className="size-5 animate-spin text-blue-500" />
                MI Coins yuklanmoqda...
              </div>
            </div>
          )}

          {/* ERROR */}
          {!coinsLoading && coinsError && (
            <div className="mt-8 rounded-[28px] border border-red-500/20 bg-red-500/5 p-8 text-center">
              <p className="font-bold text-red-500">{coinsError}</p>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-500"
              >
                <RefreshCw className="size-4" />
                Qayta yuklash
              </button>
            </div>
          )}

          {/* EMPTY */}
          {!coinsLoading && !coinsError && coins.length === 0 && (
            <div className="mt-8 rounded-[28px] border border-slate-200 bg-white p-10 text-center dark:border-white/10 dark:bg-white/[0.025]">
              <Coins className="mx-auto size-10 text-slate-400" />
              <p className="mt-4 font-bold">Hozircha MI Coins mavjud emas.</p>
              <p className="mt-2 text-sm text-slate-500">
                Keyinroq yana tekshirib ko‘ring.
              </p>
            </div>
          )}

          {/* COINS LIST */}
          {!coinsLoading && !coinsError && coins.length > 0 && (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {coins.map((coin) => (
                <button
                  key={coin.id}
                  type="button"
                  onClick={() => {
                    setSelectedCoinId(coin.id);
                    setRequestError("");
                  }}
                  aria-pressed={selectedCoinId === coin.id}
                  className={`group relative overflow-hidden rounded-[28px] border bg-white p-6 text-left transition duration-300 hover:-translate-y-1 hover:shadow-xl dark:bg-[#101a2c] ${
                    selectedCoinId === coin.id
                      ? "border-blue-500 ring-2 ring-blue-500/20"
                      : "border-slate-200 hover:border-blue-400 dark:border-white/10"
                  }`}
                >
                  <div className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-blue-500/10 blur-3xl transition group-hover:bg-blue-500/20" />

                  <div className="relative">
                    <div className="flex items-center justify-between">
                      <div className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-yellow-300 to-amber-500 shadow-lg shadow-amber-500/10">
                        <Coins className="size-7 text-amber-950" />
                      </div>

                      <span className="rounded-full border border-blue-500/20 bg-blue-500/5 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-blue-500">
                        MI COINS
                      </span>
                    </div>

                    <div className="mt-8">
                      <p className="text-3xl font-black tracking-tight tabular-nums">
                        {coin.credits.toLocaleString("en-US")}
                      </p>

                      <p className="mt-1 text-xs font-bold uppercase tracking-widest text-slate-400">
                        MI Coins
                      </p>
                    </div>

                    <div className="mt-7 flex items-end justify-between border-t border-slate-200 pt-5 dark:border-white/10">
                      <div>
                        <p className="text-xs text-slate-400">Narxi</p>

                        <p className="mt-1 text-2xl font-black text-blue-500">
                          {formatPrice(coin.price, coin.currency)}
                        </p>
                      </div>

                      <div className="flex size-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500 transition group-hover:bg-blue-600 group-hover:text-white">
                        <ArrowRight className="size-5" />
                      </div>
                    </div>

                    <div className="mt-5 flex items-center gap-2 text-xs font-bold">
                      {selectedCoinId === coin.id ? (
                        <>
                          <CheckCircle2 className="size-4 text-emerald-500" />
                          <span className="text-emerald-500">Tanlandi</span>
                        </>
                      ) : (
                        <span className="text-slate-400">
                          Tanlash uchun bosing
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* PAYMENT METHODS */}
        <section className="mt-20">
          <div className="mb-7">
            <div className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-blue-500">
              <CreditCard className="size-4" />
              To‘lov
            </div>

            <h2 className="text-3xl font-black tracking-tight">
              To‘lov usullari
            </h2>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              MI Coins xaridi uchun mavjud va rejalashtirilgan usullar.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* TELEGRAM */}
            <div className="relative overflow-hidden rounded-[28px] border border-blue-500/30 bg-white p-6 dark:bg-[#101a2c] sm:p-8">
              <div className="absolute -right-12 -top-12 size-44 rounded-full bg-blue-500/10 blur-3xl" />

              <div className="relative">
                <div className="flex items-center justify-between">
                  <div className="flex size-14 items-center justify-center rounded-2xl bg-blue-500/10">
                    <Send className="size-7 text-blue-500" />
                  </div>

                  <span className="rounded-full bg-emerald-500/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-500">
                    Asosiy usul
                  </span>
                </div>

                <h3 className="mt-6 text-2xl font-black">Telegram orqali</h3>

                <p className="mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Xarid so‘rovingiz Telegram bot orqali yuboriladi. Keyin admin
                  siz bilan bog‘lanib, to‘lovni kelishib oladi.
                </p>

                <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <ShieldCheck className="size-4 text-emerald-500" />
                  To‘lov tasdiqlangandan keyin balans to‘ldiriladi
                </div>

                {requestError && (
                  <p className="mt-4 rounded-xl bg-red-500/10 p-3 text-sm font-semibold text-red-500">
                    {requestError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handlePurchaseRequest}
                  disabled={requestLoading || !selectedCoin}
                  className="mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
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
                    Davom etish uchun avval MI Coins miqdorini tanlang.
                  </p>
                )}
              </div>
            </div>

            {/* XSOLLA */}
            <div className="relative overflow-hidden rounded-[28px] border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#101a2c] sm:p-8">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-slate-500/10">
                <CreditCard className="size-7 text-slate-500" />
              </div>

              <div className="mt-6 flex items-center gap-3">
                <h3 className="text-2xl font-black">Xsolla</h3>
                <span className="rounded-full bg-amber-500/10 px-3 py-1.5 text-[10px] font-black tracking-wider text-amber-500">
                  SOON
                </span>
              </div>

              <p className="mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
                Kelajakda bank kartalari va boshqa onlayn to‘lov usullari orqali
                xarid qilish imkoniyati qo‘shiladi.
              </p>

              <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-slate-400">
                <Clock className="size-4" />
                Hozircha mavjud emas
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="mt-16 rounded-[28px] border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-white/[0.025] sm:p-9">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-blue-500/10">
              <Sparkles className="size-5 text-blue-500" />
            </div>

            <div>
              <h2 className="text-xl font-black">Xarid jarayoni</h2>
              <p className="text-xs text-slate-500">
                MI Coins qanday hisobingizga tushadi?
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              "MI Coins miqdorini tanlaysiz",
              "Telegram orqali so‘rov yuborasiz",
              "Admin to‘lovni tekshiradi",
              "MI Coins balansingizga tushadi",
            ].map((step, index) => (
              <div key={step} className="relative flex gap-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-sm font-black text-blue-500">
                  0{index + 1}
                </div>

                <p className="pt-1 text-sm font-semibold leading-6 text-slate-600 dark:text-slate-300">
                  {step}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* FOOTER NOTE */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-200 py-7 text-center dark:border-white/10 sm:flex-row sm:text-left">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="size-4 text-emerald-500" />
            MIDEM — xavfsiz va ishonchli raqamli xaridlar
          </div>

          <p className="text-xs text-slate-400">MIDEM Store © 2026</p>
        </div>
      </div>
    </main>
  );
}
