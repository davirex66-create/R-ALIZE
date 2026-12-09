import { Search } from "lucide-react";

export function SearchBox({ placeholder, defaultValue = "", label, autoFocus = false }: { placeholder: string; defaultValue?: string; label: string; autoFocus?: boolean }) {
  return (
    <form action="/search" role="search" className="relative">
      <label htmlFor="global-search" className="sr-only">
        {label}
      </label>
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-3" aria-hidden="true" />
      <input id="global-search" name="q" type="search" defaultValue={defaultValue} placeholder={placeholder} className="input !min-h-11 !pl-9 font-sans" autoComplete="off" autoFocus={autoFocus} maxLength={200} />
    </form>
  );
}
