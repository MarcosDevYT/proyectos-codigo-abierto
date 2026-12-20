import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Link2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { isUrl, normalizeUrl } from "@/lib/api";

/**
 * Un solo campo: si pega un link compara ese producto, si escribe texto
 * busca. Así el usuario no tiene que elegir el modo.
 *
 * `initial` sólo se lee al montar: las páginas le pasan `key` con la búsqueda
 * actual para que se reinicie al navegar.
 */
export function SearchBox({ initial = "", size = "md", autoFocus }: { initial?: string; size?: "md" | "lg"; autoFocus?: boolean }) {
  const [value, setValue] = useState(initial);
  const navigate = useNavigate();
  const link = isUrl(value);

  function submit(e: FormEvent) {
    e.preventDefault();
    const input = value.trim();
    if (input.length < 2) return;
    if (link) navigate(`/comparar?url=${encodeURIComponent(normalizeUrl(input))}`);
    else navigate(`/buscar?q=${encodeURIComponent(input)}`);
  }

  const Icon = link ? Link2 : Search;

  return (
    <form onSubmit={submit} className="w-full" role="search">
      <div
        className={cn(
          "flex items-center gap-2 rounded-full border border-border bg-card pl-5 pr-1.5 shadow-lg shadow-black/5 transition-all duration-300 focus-within:border-primary focus-within:shadow-xl focus-within:shadow-primary/15",
          size === "lg" ? "h-16 md:h-[4.5rem]" : "h-14",
        )}
      >
        <Icon className={cn("shrink-0 text-muted-foreground transition-colors", link && "text-pick-ink", size === "lg" ? "size-5" : "size-4")} />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus={autoFocus}
          placeholder="Pegá el link de un producto o buscá “rtx 5060”"
          aria-label="Link de producto o búsqueda"
          className={cn("min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground", size === "lg" ? "text-base sm:text-lg" : "text-sm")}
        />
        <Button
          type="submit"
          variant={link ? "gradient" : "default"}
          size={size === "lg" ? "lg" : "default"}
          className={cn("shrink-0", size === "lg" ? "h-12 md:h-14 md:px-8" : "h-11")}
          disabled={value.trim().length < 2}
        >
          {link ? "Comparar" : "Buscar"}
        </Button>
      </div>
    </form>
  );
}
