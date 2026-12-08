interface BookingSummaryBarProps {
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
  departDate: string;
  returnDate: string;
  passengers: number;
  tripType: string;
  onEditSearch: () => void;
}

export function BookingSummaryBar({
  from, fromCode, to, toCode,
  departDate, returnDate, passengers, tripType, onEditSearch,
}: BookingSummaryBarProps) {
  return (
    <>
      <div className="bg-sapphire-dark text-primary-foreground py-3">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center gap-4 text-xs">
          <span className="font-semibold">
            {fromCode} → {toCode}
            {tripType === "return" && ` ⇄ ${toCode} → ${fromCode}`}
          </span>
          <span>• {passengers} Adult{passengers > 1 ? "s" : ""}</span>
          <div className="flex gap-8 ml-auto">
            <div>
              <span className="opacity-60">Departing</span>
              <br />
              <strong>{departDate}</strong>
              <br />
              {from} → {to}
            </div>
            {tripType === "return" && (
              <div>
                <span className="opacity-60">Returning</span>
                <br />
                <strong>{returnDate}</strong>
                <br />
                {to} → {from}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="bg-accent/10 text-center py-2">
        <button
          onClick={onEditSearch}
          className="text-xs text-primary font-semibold hover:underline"
        >
          EDIT SEARCH
        </button>
      </div>
    </>
  );
}
