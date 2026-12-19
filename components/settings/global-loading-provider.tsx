"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import GlobalLoader from "@/components/settings/global-loader";
import useTranslate from "@/hooks/use-translate";

interface GlobalLoadingProviderProps {
  children: React.ReactNode;
}

const MINIMUM_LOADER_TIME = 1500;

const isBotUserAgent = () => {
  if (typeof navigator === "undefined") return true;
  return /bot|googlebot|crawler|spider|robot|crawling|gptbot|chatgpt|claude|perplexity|bingbot|yandex|headless/i.test(
    navigator.userAgent,
  );
};

export default function GlobalLoadingProvider({
  children,
}: GlobalLoadingProviderProps) {
  const t = useTranslate();

  // Server va Client bir xil boshlanishi uchun false qo'yamiz (Hydration xato bermaydi)
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Agar bot bo'lsa yoki bu sessiyada loader allaqachon ko'rsatilgan bo'lsa — ishlatmaymiz
    if (isBotUserAgent() || sessionStorage.getItem("midem_loaded")) {
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    sessionStorage.setItem("midem_loaded", "true");
    const startedAt = Date.now();

    const finishLoading = () => {
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, MINIMUM_LOADER_TIME - elapsed);

      window.setTimeout(() => {
        setLoading(false);
      }, remaining);
    };

    if (document.readyState === "complete") {
      finishLoading();
      return;
    }

    window.addEventListener("load", finishLoading, { once: true });

    const fallbackTimer = window.setTimeout(() => {
      setLoading(false);
    }, 3000);

    return () => {
      window.removeEventListener("load", finishLoading);
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  return (
    <>
      {children}

      <AnimatePresence>
        {loading && (
          <motion.div
            initial={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
            animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
            exit={{ opacity: 0, filter: "blur(18px)", scale: 1.015 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[999999]"
            aria-hidden="true"
          >
            <GlobalLoader text={t("common.loading")} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
