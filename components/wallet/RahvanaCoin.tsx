/**
 * The Rahvana credit coin ("Original Rahvana Gold"): gold rim, teal face, the
 * Rahvana leaf mark. One shared icon for every place credits appear (header
 * wallet, price tags, unlock buttons, top-up modals).
 *
 * public/assets/images/rahvana-coin.webp is 128 x 128 (~7 KB), several times the
 * largest size it is shown at, so it stays sharp on high-DPI screens. A plain
 * <img> (not next/image) keeps it a single cached file with no placeholder swap.
 */
export const RAHVANA_COIN_SRC = "/assets/images/rahvana-coin.webp";

export interface RahvanaCoinProps {
  /** Rendered width and height in px. */
  size?: number;
  className?: string;
  /** Accessible name. Leave empty when the coin sits next to text that says "credits". */
  label?: string;
}

export default function RahvanaCoin({ size = 16, className = "", label }: RahvanaCoinProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={RAHVANA_COIN_SRC}
      width={size}
      height={size}
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      draggable={false}
      decoding="async"
      className={`inline-block shrink-0 align-middle drop-shadow-[0_1px_1px_rgba(0,0,0,0.18)] select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
