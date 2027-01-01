import type { PaginatedData } from '@/types/api';
import type { BookingStatus, BookingView } from '@/types/booking';
import type { ListBookingsParams } from '@/types/dashboard';

/** Upper bound of `limit` accepted by the backend list endpoints. */
const MAX_BACKEND_LIMIT = 100;

type ListBookingsFn = (
  params: ListBookingsParams,
  signal?: AbortSignal,
) => Promise<PaginatedData<BookingView>>;

interface BookingSource {
  status?: BookingStatus;
  /** Limits the source to appointments starting after or before the current moment. */
  starts?: 'future' | 'past';
}

interface BookingViewDefinition {
  sources: readonly BookingSource[];
  sortOrder: 'asc' | 'desc';
}

/**
 * The list endpoints accept a single status, so views that span several statuses are described as
 * a list of sources and merged in `fetchBookingView` with exact totals and page boundaries.
 */
export const customerBookingViews = {
  upcoming: { sources: [{ status: 'CONFIRMED', starts: 'future' }], sortOrder: 'asc' },
  pending: { sources: [{ status: 'PENDING_PAYMENT' }], sortOrder: 'asc' },
  past: {
    sources: [
      { status: 'COMPLETED' },
      { status: 'NO_SHOW' },
      { status: 'CONFIRMED', starts: 'past' },
    ],
    sortOrder: 'desc',
  },
  cancelled: {
    sources: [
      { status: 'CANCELLED_BY_CUSTOMER' },
      { status: 'CANCELLED_BY_BUSINESS' },
      { status: 'EXPIRED' },
    ],
    sortOrder: 'desc',
  },
} as const satisfies Record<string, BookingViewDefinition>;

export type CustomerBookingViewKey = keyof typeof customerBookingViews;

export const ownerBookingViews = {
  upcoming: { sources: [{ status: 'CONFIRMED', starts: 'future' }], sortOrder: 'asc' },
  needsUpdate: { sources: [{ status: 'CONFIRMED', starts: 'past' }], sortOrder: 'asc' },
  incoming: { sources: [{ status: 'PENDING_PAYMENT' }], sortOrder: 'asc' },
  completed: { sources: [{ status: 'COMPLETED' }], sortOrder: 'desc' },
  noShow: { sources: [{ status: 'NO_SHOW' }], sortOrder: 'desc' },
  cancelled: {
    sources: [{ status: 'CANCELLED_BY_CUSTOMER' }, { status: 'CANCELLED_BY_BUSINESS' }],
    sortOrder: 'desc',
  },
  expired: { sources: [{ status: 'EXPIRED' }], sortOrder: 'desc' },
  all: { sources: [{}], sortOrder: 'desc' },
} as const satisfies Record<string, BookingViewDefinition>;

export type OwnerBookingViewKey = keyof typeof ownerBookingViews;

function toParams(source: BookingSource, now: Date): ListBookingsParams {
  return {
    status: source.status,
    fromDate: source.starts === 'future' ? now.toISOString() : undefined,
    toDate: source.starts === 'past' ? now.toISOString() : undefined,
  };
}

/** Reads the first `count` rows of one source, in as few backend pages as possible. */
async function fetchHead(
  list: ListBookingsFn,
  params: ListBookingsParams,
  count: number,
  signal?: AbortSignal,
): Promise<{ items: BookingView[]; total: number }> {
  const limit = Math.min(count, MAX_BACKEND_LIMIT);
  const first = await list({ ...params, page: 1, limit }, signal);
  const items = [...first.items];
  for (let page = 2; items.length < count && page <= first.totalPages; page += 1) {
    items.push(...(await list({ ...params, page, limit }, signal)).items);
  }
  return { items, total: first.total };
}

export async function fetchBookingView(
  list: ListBookingsFn,
  view: BookingViewDefinition,
  options: { page: number; limit: number; search?: string; now?: Date },
  signal?: AbortSignal,
): Promise<PaginatedData<BookingView>> {
  const { page, limit, search } = options;
  const now = options.now ?? new Date();
  const paramsFor = (source: BookingSource): ListBookingsParams => ({
    ...toParams(source, now),
    search: search || undefined,
    sortBy: 'startAt',
    sortOrder: view.sortOrder,
  });

  const [onlySource] = view.sources;
  if (onlySource && view.sources.length === 1) {
    return list({ ...paramsFor(onlySource), page, limit }, signal);
  }

  const heads = await Promise.all(
    view.sources.map((source) => fetchHead(list, paramsFor(source), page * limit, signal)),
  );
  const direction = view.sortOrder === 'asc' ? 1 : -1;
  const merged = heads
    .flatMap((head) => head.items)
    .sort(
      (a, b) =>
        direction * (Date.parse(a.startAt) - Date.parse(b.startAt)) || b.id.localeCompare(a.id),
    );
  const total = heads.reduce((sum, head) => sum + head.total, 0);

  return {
    items: merged.slice((page - 1) * limit, page * limit),
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

/** Counts a view from backend totals, never from the rows that happen to be loaded. */
export async function countBookingView(
  list: ListBookingsFn,
  view: BookingViewDefinition,
  signal?: AbortSignal,
  now: Date = new Date(),
): Promise<number> {
  const pages = await Promise.all(
    view.sources.map((source) => list({ ...toParams(source, now), page: 1, limit: 1 }, signal)),
  );
  return pages.reduce((sum, page) => sum + page.total, 0);
}
