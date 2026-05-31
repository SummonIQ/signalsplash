import ReactCountryFlag from 'react-country-flag';

export function CountryFlag({ code, className }: { code?: string | null; className?: string }) {
  if (!code) return null;
  return (
    <ReactCountryFlag
      countryCode={code.toUpperCase()}
      svg
      className={className ?? 'h-[0.8em] w-[1.1em] rounded-[2px]'}
      aria-label={code.toUpperCase()}
    />
  );
}

export function CountryLabel({ code, className }: { code?: string | null; className?: string }) {
  if (!code) return <span className={className}>—</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 ${className ?? ''}`}>
      <CountryFlag code={code} />
      <span>{code.toUpperCase()}</span>
    </span>
  );
}
