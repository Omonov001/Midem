"use client";

import { useState, useEffect } from "react";
import { useTheme } from "@/components/ui/theme-provider";
import { useParams, usePathname } from "next/navigation";
import { navLinks } from "@/constants";
import { cn } from "@/lib/utils";
import useTranslate from "@/hooks/use-translate";
import Link from "next/link";
import Logo from "./logo";
import ModeToggle from "./mode-toggle";
import UserBox from "./user-box";
import LanguageChanger from "./language-changer";

function Navbar() {
  const [mounted, setMounted] = useState(false);

  const { resolvedTheme } = useTheme();
  const t = useTranslate();
  const { lng } = useParams();
  const pathname = usePathname();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const isDark = resolvedTheme === "dark";

  const getHref = (route: string) =>
    route === "" ? `/${lng}` : `/${lng}/${route}`;

  const isLinkActive = (route: string) => {
    const href = getHref(route);

    return route === ""
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      {/* HEADER */}
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-[70] flex h-16 items-center justify-between border-b px-4 backdrop-blur-xl transition-colors duration-300 lg:h-[10vh] lg:px-8",
          isDark
            ? "border-white/5 bg-slate-950/80"
            : "border-slate-200 bg-white/80",
        )}
      >
        <Logo />

        {/* DESKTOP NAV */}
        <nav className="hidden items-center gap-6 md:flex">
          {navLinks.map((link) => {
            const active = isLinkActive(link.route);

            return (
              <Link
                href={getHref(link.route)}
                key={link.route}
                className={cn(
                  "relative flex items-center gap-2 font-medium transition-colors duration-300",
                  active
                    ? "text-blue-600 after:absolute after:-bottom-[3.5vh] after:left-0 after:h-[2px] after:w-full after:bg-blue-500"
                    : isDark
                      ? "text-slate-400 hover:text-blue-500"
                      : "text-slate-600 hover:text-blue-600",
                )}
              >
                {link.icon && <link.icon className="size-4" />}
                {t(link.name)}
              </Link>
            );
          })}
        </nav>

        {/* RIGHT */}
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 sm:flex">
            <LanguageChanger />
            <ModeToggle />
          </div>

          <UserBox />
        </div>
      </header>

      {/* MOBILE BOTTOM NAV */}
      <nav
        className={cn(
          "fixed inset-x-0 bottom-0 z-[70] border-t backdrop-blur-xl md:hidden",
          isDark
            ? "border-white/10 bg-slate-950/95 text-white"
            : "border-slate-200 bg-white/95 text-slate-900",
        )}
        style={{
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <div className="flex h-14 items-center justify-around px-1">
          {navLinks.map((link) => {
            const active = isLinkActive(link.route);
            const Icon = link.icon;

            return (
              <Link
                href={getHref(link.route)}
                key={link.route}
                className={cn(
                  "flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 transition-colors",
                  active
                    ? "text-blue-500"
                    : isDark
                      ? "text-slate-400"
                      : "text-slate-500",
                )}
              >
                {Icon && (
                  <Icon
                    className={cn(
                      "size-[22px] transition-transform",
                      active && "scale-110 stroke-[2.5px]",
                    )}
                  />
                )}

                <span
                  className={cn(
                    "max-w-full truncate px-1 text-[9px] font-semibold",
                    active && "font-black",
                  )}
                >
                  {t(link.name)}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

export default Navbar;
