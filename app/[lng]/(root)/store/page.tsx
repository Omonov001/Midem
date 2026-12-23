/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/immutability */
"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { Coins, Wallet, Send, CreditCard, RefreshCw } from "lucide-react";

type CoinOption = {
  id: string;
  credits: number;
  price: number;
  currency: "USD";
};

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

  // PACKAGES
  useEffect(() => {
    const controller = new AbortController();

    async function fetchCoins() {
      try {
        setCoinsLoading(true);
        setCoinsError("");

        const response = await fetch("/api/store/credit-packages", {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) throw new Error("Xatolik");

        const data = await response.json();

        if (!data.success || !Array.isArray(data.coins)) {
          throw new Error("Noto‘g‘ri API javobi");
        }

        setCoins(data.coins);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;

        console.error(error);
        setCoinsError("Yuklashda xatolik.");
      } finally {
        if (!controller.signal.aborted) {
          setCoinsLoading(false);
        }
      }
    }

    fetchCoins();
    return () => controller.abort();
  }, []);

  // BALANCE
  useEffect(() => {
    if (!isLoaded) return;

    if (!user?.id) {
      setBalance(0);
      setBalanceLoading(false);
      return;
    }

    const currentUserId = user.id;
    const controller = new AbortController();

    async function fetchBalance() {
      try {
        setBalanceLoading(true);

        const response = await fetch(`/api/users/${currentUserId}`, {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) throw new Error("Balans xatoligi");

        const data = await response.json();

        if (!controller.signal.aborted) {
          setBalance(Number(data.miCredits ?? 0));
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        console.error(error);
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

  // PURCHASE
  const handlePurchaseRequest = async () => {
    if (!isLoaded) return;

    if (!user) {
      setRequestError("Avval tizimga kiring.");
      return;
    }

    if (!selectedCoin) {
      setRequestError("Paket tanlanmagan.");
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
        throw new Error(data.error || "Xatolik yuz berdi.");
      }

      window.location.href = data.telegramUrl;
    } catch (error) {
      console.error(error);

      setRequestError(
        error instanceof Error ? error.message : "Xatolik yuz berdi.",
      );
    } finally {
      setRequestLoading(false);
    }
  };

  const surface =
    "border border-slate-200/80 bg-white dark:border-white/[0.08] dark:bg-[#101827]";

  return (
    <main className="min-h-screen text-slate-900 dark:text-white my-14">
      <div className="mx-auto max-w-3xl px-3 py-5 sm:px-5 sm:py-8">
        {/* HEADER */}
        <div className="mb-5 text-xl font-black tracking-wide">
          MIDEM <span className="text-blue-500">STORE</span>
        </div>

        {/* BALANCE */}
        <section className={`${surface} mb-6 rounded-xl p-3`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-lg bg-amber-400/10 text-amber-500">
                <Coins className="size-5" />
              </div>

              <div>
                <p className="text-[10px] font-bold text-slate-400">
                  MI COINS Hisobingiz
                </p>
                <p className="text-xl font-black tabular-nums">
                  {balanceLoading ? "..." : balance.toLocaleString("en-US")}
                </p>
              </div>
            </div>

            <Wallet className="size-5 text-slate-400" />
          </div>
        </section>

        {/* MI COINS */}
        <section id="credits">
          <h2 className="mb-3 text-lg font-black">MI Coins</h2>

          {coinsLoading && (
            <div className={`${surface} flex justify-center rounded-xl p-8`}>
              <RefreshCw className="size-5 animate-spin text-blue-500" />
            </div>
          )}

          {!coinsLoading && coinsError && (
            <div className="rounded-xl border border-red-500/20 p-4 text-sm text-red-500">
              {coinsError}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="ml-2 font-bold underline"
              >
                Qayta urinish
              </button>
            </div>
          )}

          {!coinsLoading && !coinsError && coins.length === 0 && (
            <div
              className={`${surface} rounded-xl p-5 text-center text-sm text-slate-400`}
            >
              Paketlar mavjud emas.
            </div>
          )}

          {!coinsLoading && !coinsError && coins.length > 0 && (
            <div className="flex flex-col gap-2">
              {coins.map((coin) => {
                const isSelected = selectedCoinId === coin.id;

                return (
                  <div
                    key={coin.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors ${
                      isSelected
                        ? "border-blue-500 bg-blue-500/[0.05]"
                        : "border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#101827]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Coins className="size-5 shrink-0 text-amber-500" />

                      <span className="text-base font-black tabular-nums">
                        {coin.credits.toLocaleString("en-US")}
                        <span className="ml-1 text-[10px] text-slate-400">
                          MI
                        </span>
                      </span>
                    </div>

                    <span className="shrink-0 text-sm font-black text-blue-500">
                      {formatPrice(coin.price, coin.currency)}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCoinId(coin.id);
                        setRequestError("");
                        document.getElementById("payment")?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      }}
                      className="h-9 shrink-0 rounded-lg bg-blue-600 px-4 text-xs font-black text-white transition-colors hover:bg-blue-500"
                    >
                      BUY
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* PAYMENT */}
        <section id="payment" className="mt-8 scroll-mt-5">
          <h2 className="mb-3 text-lg font-black">To‘lov</h2>

          <div className={`${surface} rounded-xl p-4`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Send className="size-5 text-blue-500" />
                <span className="text-sm font-bold">Telegram</span>
              </div>

              <span className="text-xs font-bold text-emerald-500">ACTIVE</span>
            </div>

            {selectedCoin && (
              <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 text-sm dark:border-white/10">
                <span className="font-bold">
                  {selectedCoin.credits.toLocaleString("en-US")} MI
                </span>
                <span className="font-black text-blue-500">
                  {formatPrice(selectedCoin.price, selectedCoin.currency)}
                </span>
              </div>
            )}

            {requestError && (
              <p className="mt-3 text-xs text-red-500">{requestError}</p>
            )}

            <button
              type="button"
              onClick={handlePurchaseRequest}
              disabled={requestLoading || !selectedCoin || !isLoaded}
              className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-sm font-bold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {requestLoading ? (
                <>
                  <RefreshCw className="size-4 animate-spin" />
                  Yuborilmoqda...
                </>
              ) : (
                <>
                  <Send className="size-4" />
                  Sotib olish
                </>
              )}
            </button>
          </div>

          {/* XSOLLA */}
          <div
            className={`${surface} mt-2 flex items-center justify-between rounded-xl p-3`}
          >
            <div className="flex items-center gap-2">
              <CreditCard className="size-5 text-slate-400" />
              <span className="text-sm font-bold">Xsolla</span>
            </div>

            <span className="text-xs font-bold text-amber-500">SOON</span>
          </div>
        </section>

        <footer className="mt-8 border-t border-slate-200 pt-4 text-center text-[10px] text-slate-400 dark:border-white/10">
          MIDEM Store © 2026
        </footer>
      </div>
    </main>
  );
}
