/**
 * Logotipo RƎALIZE. — la E se refleja horizontalmente con CSS sobre la misma
 * fuente (Space Grotesk) para que la E invertida sea perfectamente coherente
 * con el resto de letras, en lugar de depender del glifo Ǝ de cada fuente.
 */
export function Logo({ size = "md", className = "" }: { size?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  const sizes = { sm: "text-xl", md: "text-[1.75rem]", lg: "text-5xl", xl: "text-[clamp(3.5rem,12vw,9rem)]" };
  return (
    <span className={`font-display font-bold tracking-[-0.045em] leading-none select-none ${sizes[size]} ${className}`} aria-label="RƎALIZE." role="img">
      <span aria-hidden="true">
        R<span className="inline-block -scale-x-100">E</span>ALIZE<span className="text-accent">.</span>
      </span>
    </span>
  );
}

/** Variante de texto en línea para usar dentro de frases. */
export function BrandName() {
  return (
    <span className="font-display font-bold whitespace-nowrap" aria-label="RƎALIZE.">
      <span aria-hidden="true">
        R<span className="inline-block -scale-x-100">E</span>ALIZE<span className="text-accent">.</span>
      </span>
    </span>
  );
}
