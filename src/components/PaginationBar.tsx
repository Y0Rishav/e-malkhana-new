import Link from "next/link";

export function PaginationBar({
  page,
  totalPages,
  totalCount,
  buildHref,
}: {
  page: number;
  totalPages: number;
  totalCount: number;
  buildHref: (targetPage: number) => string;
}) {
  const safeTotalPages = Math.max(1, totalPages);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
      <p>
        Showing page <span className="font-semibold font-mono">{page}</span> of{" "}
        <span className="font-semibold font-mono">{safeTotalPages}</span> ({totalCount} total records)
      </p>

      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link
            href={buildHref(page - 1)}
            className="rounded border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50"
          >
            Previous
          </Link>
        ) : (
          <span className="rounded border border-slate-200 bg-slate-100 px-3 py-1.5 font-semibold text-slate-400">
            Previous
          </span>
        )}

        {page < safeTotalPages ? (
          <Link
            href={buildHref(page + 1)}
            className="rounded border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50"
          >
            Next
          </Link>
        ) : (
          <span className="rounded border border-slate-200 bg-slate-100 px-3 py-1.5 font-semibold text-slate-400">
            Next
          </span>
        )}
      </div>
    </div>
  );
}
