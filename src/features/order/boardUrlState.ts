import type { BoardFilters } from '@/components/admin-orders/BoardFilterDrawer';
import { DAY_SORTS, DAY_TABS, ORDER_SORTS, ORDER_TABS, PAGE_SIZES } from '@/features/order/adminBoardUtils';
import type { BoardView, DateBasis, DayTab, OrderTab } from '@/types/adminOrders';

/**
 * Status layar admin Pesanan di URL (?from=…&to=…&tab=…), supaya periode, tab, filter, pencarian & halaman
 * tetap ada setelah muat ulang / kembali dari halaman lain, dan tautannya bisa dibagikan ke admin lain.
 * Nilai bawaan tidak ditulis agar URL tetap pendek.
 */
export interface BoardUrlState {
  view: BoardView;
  basis: DateBasis;
  from: string;
  to: string;
  dayTab: DayTab | null;
  orderTab: OrderTab | null;
  daySort: string;
  orderSort: string;
  search: string;
  page: number;
  pageSize: number;
  filters: BoardFilters;
}

export const DEFAULT_PAGE_SIZE = 25;
export const DEFAULT_DAY_SORT = 'DATE_ASC';
export const DEFAULT_ORDER_SORT = 'NEWEST';

type Params = Record<string, string | string[] | undefined>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const list = (v: string | string[] | undefined) =>
  one(v)
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
const pick = <T extends string>(v: string | string[] | undefined, allowed: readonly T[]): T | null => {
  const value = one(v).toUpperCase() as T;
  return allowed.includes(value) ? value : null;
};

export function readBoardUrlState(params: Params, today: string): BoardUrlState {
  let from = one(params.from);
  let to = one(params.to);
  if (!DATE_RE.test(from)) from = today;
  if (!DATE_RE.test(to) || to < from) to = from;

  const view: BoardView = one(params.view) === 'orders' ? 'orders' : 'days';
  const tab = one(params.tab).toUpperCase();
  const size = Number(one(params.size));
  const page = Number(one(params.page));
  const menuId = one(params.menu);

  return {
    view,
    basis: one(params.basis).toUpperCase() === 'CREATED' ? 'CREATED' : 'DELIVERY',
    from,
    to,
    dayTab: view === 'days' ? pick(tab, DAY_TABS.map((t) => t.id)) : null,
    orderTab: view === 'orders' ? pick(tab, ORDER_TABS.map((t) => t.id)) : null,
    daySort: pick(params.sort, DAY_SORTS.map((s) => s.id)) ?? DEFAULT_DAY_SORT,
    orderSort: pick(params.sort, ORDER_SORTS.map((s) => s.id)) ?? DEFAULT_ORDER_SORT,
    search: one(params.q),
    page: Number.isInteger(page) && page > 1 ? page : 1,
    pageSize: (PAGE_SIZES as readonly number[]).includes(size) ? size : DEFAULT_PAGE_SIZE,
    filters: {
      fulfillment: list(params.fm),
      zones: list(params.zone),
      drivers: list(params.driver),
      outlets: list(params.outlet),
      categories: list(params.cat),
      payments: list(params.pay),
      vouchers: list(params.voucher),
      refunds: list(params.refund),
      menu: menuId ? { id: menuId, name: one(params.menuName) || 'Menu' } : null,
    },
  };
}

/** Parameter URL untuk setParams; nilai bawaan → undefined (dihapus dari URL). */
export function boardUrlParams(state: {
  view: BoardView;
  basis: DateBasis;
  from: string;
  to: string;
  tab: string;
  sort: string;
  search: string;
  page: number;
  pageSize: number;
  filters: BoardFilters;
  today: string;
}): Record<string, string | undefined> {
  const { view, basis, from, to, tab, sort, search, page, pageSize, filters, today } = state;
  const join = (xs: string[]) => (xs.length > 0 ? xs.join(',') : undefined);
  const defaultSort = view === 'days' ? DEFAULT_DAY_SORT : DEFAULT_ORDER_SORT;
  const isToday = from === today && to === today;
  return {
    view: view === 'orders' ? 'orders' : undefined,
    basis: basis === 'CREATED' ? 'created' : undefined,
    from: isToday ? undefined : from,
    to: isToday ? undefined : to,
    tab: tab.toLowerCase(),
    sort: sort === defaultSort ? undefined : sort.toLowerCase(),
    q: search || undefined,
    page: page > 1 ? String(page) : undefined,
    size: pageSize === DEFAULT_PAGE_SIZE ? undefined : String(pageSize),
    fm: join(filters.fulfillment),
    zone: join(filters.zones),
    driver: join(filters.drivers),
    outlet: join(filters.outlets),
    cat: join(filters.categories),
    pay: join(filters.payments),
    voucher: join(filters.vouchers),
    refund: join(filters.refunds),
    menu: filters.menu?.id,
    menuName: filters.menu?.name,
  };
}
