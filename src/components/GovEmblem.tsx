export function GovEmblem({ className = "h-11 w-11" }: { className?: string }) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src="/images/Jharkhand_Police_Logo_(India).svg"
      alt="Jharkhand Police Official Logo"
      width={310}
      height={270}
      className={`${className} object-contain`}
    />
  );
}
