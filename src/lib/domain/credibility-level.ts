/** Umbrales de nivel de CREDIBILITY (compartido cliente/servidor). */
export function credibilityLevel(score: number): number {
  if (score >= 120) return 4;
  if (score >= 60) return 3;
  if (score >= 25) return 2;
  if (score >= 5) return 1;
  return 0;
}
