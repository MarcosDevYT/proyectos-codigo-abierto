import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { History, Search, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeButton } from "./theme-button";

/** Márgenes laterales de LiftFreelance: todo el ancho, con aire en pantallas grandes. */
export const GUTTER = "px-4 md:px-6 lg:px-12 2xl:px-16";

function NavItem({ to, icon: Icon, children }: { to: string; icon: typeof History; children: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold transition sm:px-4",
          isActive ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )
      }
    >
      <Icon className="size-4" />
      <span className="hidden sm:inline">{children}</span>
    </NavLink>
  );
}

export function Layout() {
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Cada pantalla nueva arranca arriba. Con llaves: en Chrome nuevo scrollTo
  // devuelve una promesa y React la tomaría como función de limpieza.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header
        className={cn(
          "sticky top-0 z-40 w-full transition-all duration-300",
          scrolled ? "border-b border-border/60 bg-background/75 backdrop-blur-xl" : "bg-transparent",
        )}
      >
        <nav className={cn("flex h-16 items-center justify-between gap-3 md:h-[4.5rem]", GUTTER)}>
          <Link to="/" className="group flex min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-secondary to-primary text-black shadow-lg shadow-primary/20 transition-transform duration-300 group-hover:rotate-12">
              <TrendingDown className="size-4.5" strokeWidth={2.5} />
            </span>
            <span className="truncate text-lg font-black tracking-tight">
              compará<span className="text-deal-ink">.</span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <NavItem to="/buscar" icon={Search}>
              Buscar
            </NavItem>
            <NavItem to="/historial" icon={History}>
              Historial
            </NavItem>
            <ThemeButton />
          </div>
        </nav>
      </header>

      <main className={cn("w-full flex-1 pb-16 pt-4 md:pt-6", GUTTER)}>
        <Outlet />
      </main>

      <footer className={cn("border-t border-border/60 py-8", GUTTER)}>
        <div className="flex flex-col gap-3 text-xs leading-relaxed text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p className="max-w-3xl">
            Precios leídos en vivo de cada tienda; pueden cambiar sin aviso. Confirmá precio, stock y condiciones en la
            tienda antes de comprar. El puntaje de confianza es una heurística propia, no una calificación oficial.
          </p>
          <p className="font-semibold text-foreground">
            compará<span className="text-deal-ink">.</span> · hardware en Argentina
          </p>
        </div>
      </footer>
    </div>
  );
}
