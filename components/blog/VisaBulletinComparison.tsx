type VisaBulletinComparisonProps = {
  bulletinMonth: string;
  chargeability: string;
  finalActionDate: string;
  datesForFilingDate: string;
};

export default function VisaBulletinComparison({
  bulletinMonth,
  chargeability,
  finalActionDate,
  datesForFilingDate,
}: VisaBulletinComparisonProps) {
  return (
    <figure
      className="border-border bg-card my-8 overflow-hidden rounded-3xl border shadow-sm"
      aria-labelledby="visa-bulletin-comparison-title"
    >
      <div className="border-border bg-primary/5 border-b px-5 py-5 sm:px-7">
        <p className="text-primary text-xs font-semibold tracking-[0.14em] uppercase">
          F-4 family-sponsored category · {bulletinMonth}
        </p>
        <h3
          id="visa-bulletin-comparison-title"
          className="text-foreground mt-2 text-xl font-bold tracking-tight sm:text-2xl"
        >
          Two dates, two different purposes
        </h3>
        <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
          Example for applicants chargeable to {chargeability}.
        </p>
      </div>

      <div className="grid gap-0 sm:grid-cols-2">
        <div className="border-border border-b p-5 sm:border-r sm:border-b-0 sm:p-7">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="bg-primary h-2.5 w-2.5 rounded-full" />
            <p className="text-foreground text-sm font-semibold">Final Action Date</p>
          </div>
          <p className="text-foreground mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            {finalActionDate}
          </p>
          <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
            This date controls when a visa number may be available for final action. Your priority
            date must be earlier than this cutoff, subject to the remaining eligibility and
            processing requirements.
          </p>
          <div className="border-primary/20 bg-primary/5 mt-5 rounded-xl border p-3">
            <p className="text-primary text-xs font-semibold">Think: visa number availability</p>
          </div>
        </div>

        <div className="p-5 sm:p-7">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-sky-500" />
            <p className="text-foreground text-sm font-semibold">Dates for Filing</p>
          </div>
          <p className="text-foreground mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            {datesForFilingDate}
          </p>
          <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
            This date can allow eligible applicants to begin submitting documents to the National
            Visa Center after receiving its notification and instructions. It does not mean a visa
            number is ready for final action.
          </p>
          <div className="mt-5 rounded-xl border border-sky-500/20 bg-sky-500/5 p-3">
            <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
              Think: NVC document submission
            </p>
          </div>
        </div>
      </div>

      <figcaption className="border-border bg-muted/30 text-muted-foreground border-t px-5 py-4 text-xs leading-relaxed sm:px-7">
        A priority date must be earlier than the listed cutoff date. These are historical example
        dates from the {bulletinMonth} Visa Bulletin, not current processing estimates.
      </figcaption>
    </figure>
  );
}
