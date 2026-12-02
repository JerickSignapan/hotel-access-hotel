/** Teal tile with a shield + keyhole glyph, as in the sidebar logo. */
export function BrandMark() {
  return (
    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#13857a]">
      <svg
        viewBox="0 0 24 24"
        className="size-[18px]"
        fill="none"
        stroke="white"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
        <circle cx="12" cy="10.5" r="1.75" />
        <path d="M12 12.25V15" />
      </svg>
    </div>
  );
}
