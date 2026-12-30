/**
 * Colores reglamentarios de los discos olímpicos (25, 20, 15, 10 y 5 kg).
 * Cada categoría toma un disco según su orden. `height` es el tamaño relativo en la barra.
 */
const PLATES = [
  { bg: "var(--color-plate-red)", fg: "#fff" },
  { bg: "var(--color-plate-blue)", fg: "#fff" },
  { bg: "var(--color-plate-yellow)", fg: "var(--color-iron)" },
  { bg: "var(--color-plate-green)", fg: "#fff" },
  { bg: "#fff", fg: "var(--color-iron)" },
];

export function plate(index: number) {
  return PLATES[index % PLATES.length];
}
