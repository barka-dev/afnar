import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { listOrders, orderCounts, shiftDate, todayInMorocco, type OrderRecord as Order } from "@/lib/server/orders";
import { ORDER_STATUSES, STATUS_LABEL, isOrderStatus } from "@/lib/order-status";
import { PageHeader, StatusBadge, inputCls } from "../../_ui/ui";
import { dayKey, dayLabel, dh, phone } from "../../_ui/format";

export const metadata: Metadata = { title: "Commandes" };
export const dynamic = "force-dynamic";

const isDay = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const TIME = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Casablanca", hour: "2-digit", minute: "2-digit" });
const time = (iso: string) => TIME.format(new Date(iso));
const items = (o: Order) => o.lines.reduce((n, l) => n + l.qty, 0);

/** Orders of the page, grouped by day (Morocco time), keeping the newest-first order. */
function groupByDay(orders: Order[]) {
  const groups: { key: string; orders: Order[] }[] = [];
  for (const o of orders) {
    const key = dayKey(o.createdAt);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.orders.push(o);
    else groups.push({ key, orders: [o] });
  }
  return groups;
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const status = isOrderStatus(sp.statut) ? sp.statut : undefined;
  const q = (sp.q ?? "").slice(0, 80);
  const page = Math.max(1, Number(sp.page) || 1);
  let from = isDay(sp.du) ? sp.du : undefined;
  let to = isDay(sp.au) ? sp.au : undefined;
  if (from && to && from > to) [from, to] = [to, from];

  const today = todayInMorocco();
  const [{ orders, total, pages, byDay }, counts] = await Promise.all([listOrders({ status, q, page, from, to }), orderCounts({ from, to })]);

  const url = (p: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    const merged = { statut: status, q: q || undefined, du: from, au: to, ...p };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== "" && !(k === "page" && Number(v) === 1)) u.set(k, String(v));
    const s = u.toString();
    return `/admin/commandes${s ? `?${s}` : ""}`;
  };

  const presets: { label: string; du?: string; au?: string }[] = [
    { label: "Toutes les dates" },
    { label: "Aujourd'hui", du: today, au: today },
    { label: "Hier", du: shiftDate(today, -1), au: shiftDate(today, -1) },
    { label: "7 derniers jours", du: shiftDate(today, -6), au: today },
    { label: "30 derniers jours", du: shiftDate(today, -29), au: today },
  ];
  const activePreset = presets.find((p) => p.du === from && p.au === to);
  const filtered = !!(q || status || from || to);
  const groups = groupByDay(orders);
  const dayHeader = (key: string) => {
    const d = byDay[key];
    return (
      <>
        <span className="font-medium text-ink">{dayLabel(key, today)}</span>
        {d && (
          <span className="text-muted">
            {d.n} commande{d.n > 1 ? "s" : ""} · {dh(d.total)}
          </span>
        )}
      </>
    );
  };

  return (
    <>
      <PageHeader title="Commandes" subtitle={`${counts.all} commande${counts.all > 1 ? "s" : ""}${from || to ? " sur la période" : " au total"}`} />

      {/* Status */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {[{ key: undefined, label: "Toutes", n: counts.all }, ...ORDER_STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s], n: counts[s] }))].map((t) => (
          <Link
            key={t.label}
            href={url({ statut: t.key, page: 1 })}
            aria-current={status === t.key ? "page" : undefined}
            className="flex min-h-9 shrink-0 items-center gap-2 rounded-full border border-stone bg-white px-3.5 text-sm text-muted transition-colors hover:border-ink hover:text-ink aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-ivory"
          >
            {t.label}
            <span className="text-xs tabular-nums opacity-70">{t.n}</span>
          </Link>
        ))}
      </div>

      {/* Dates */}
      <div className="mt-4 rounded-lg border border-stone/70 bg-white p-3">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 sm:flex-wrap">
          {presets.map((p) => (
            <Link
              key={p.label}
              href={url({ du: p.du, au: p.au, page: 1 })}
              aria-current={activePreset === p ? "page" : undefined}
              className="flex min-h-8 shrink-0 items-center rounded-md px-3 text-sm text-muted transition-colors hover:bg-sand/60 hover:text-ink aria-[current=page]:bg-sand aria-[current=page]:text-ink"
            >
              {p.label}
            </Link>
          ))}
        </div>
        <form action="/admin/commandes" className="mt-3 flex flex-wrap items-end gap-2 border-t border-stone/60 pt-3">
          {status && <input type="hidden" name="statut" value={status} />}
          {q && <input type="hidden" name="q" value={q} />}
          <label className="text-xs text-muted">
            Du
            <input type="date" name="du" defaultValue={from} max={today} className={`${inputCls} mt-1 w-40`} />
          </label>
          <label className="text-xs text-muted">
            Au
            <input type="date" name="au" defaultValue={to} max={today} className={`${inputCls} mt-1 w-40`} />
          </label>
          <button className="h-10 rounded-md border border-ink px-4 text-sm hover:bg-ink hover:text-ivory">Filtrer</button>
          {(from || to) && (
            <Link href={url({ du: undefined, au: undefined, page: 1 })} className="h-10 px-2 text-sm leading-10 text-muted underline-offset-4 hover:text-ink hover:underline">
              Effacer les dates
            </Link>
          )}
        </form>
      </div>

      {/* Search */}
      <form className="mt-4 flex gap-2" action="/admin/commandes">
        {status && <input type="hidden" name="statut" value={status} />}
        {from && <input type="hidden" name="du" value={from} />}
        {to && <input type="hidden" name="au" value={to} />}
        <input name="q" defaultValue={q} placeholder="Rechercher : réf., nom, téléphone, ville…" className={inputCls} type="search" />
        <button className="shrink-0 rounded-md bg-ink px-4 text-sm text-ivory hover:bg-gold-dark">Rechercher</button>
      </form>

      {orders.length === 0 ? (
        <p className="mt-10 rounded-lg border border-dashed border-stone bg-white/60 py-16 text-center text-sm text-muted">
          {filtered ? "Aucune commande ne correspond." : "Aucune commande pour le moment. Elles apparaîtront ici dès qu'une cliente commande."}
        </p>
      ) : (
        <>
          {/* Phones: cards, one block per day */}
          <div className="mt-4 space-y-5 md:hidden">
            {groups.map((g) => (
              <section key={g.key}>
                <h2 className="mb-2 flex items-baseline justify-between gap-3 border-b border-stone/70 pb-1.5 text-sm">{dayHeader(g.key)}</h2>
                <ul className="space-y-2">
                  {g.orders.map((o) => (
                    <li key={o.id}>
                      <Link href={`/admin/commandes/${o.id}`} className="block rounded-lg border border-stone/70 bg-white p-4 active:bg-sand/60">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate">{o.customer.fullName}</p>
                            <p className="mt-0.5 text-xs text-muted">
                              {o.customer.city} · {phone(o.customer.phone)}
                            </p>
                          </div>
                          <StatusBadge status={o.status} />
                        </div>
                        <div className="mt-3 flex items-end justify-between text-xs text-muted">
                          <span>
                            {o.ref} · {time(o.createdAt)}
                            <br />
                            {items(o)} article(s)
                          </span>
                          <span className="text-base tabular-nums text-ink">{dh(o.total)}</span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {/* Tablet / desktop: table with a header row per day */}
          <div className="mt-4 hidden overflow-hidden rounded-lg border border-stone/70 bg-white md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-stone/70 bg-sand/40 text-start text-xs text-muted">
                <tr>
                  <th className="px-4 py-3 text-start font-normal">Commande</th>
                  <th className="px-4 py-3 text-start font-normal">Cliente</th>
                  <th className="px-4 py-3 text-start font-normal">Ville</th>
                  <th className="px-4 py-3 text-end font-normal">Articles</th>
                  <th className="px-4 py-3 text-end font-normal">Total</th>
                  <th className="px-4 py-3 text-start font-normal">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone/60">
                {groups.map((g) => (
                  <Fragment key={g.key}>
                    <tr className="bg-ivory">
                      <th colSpan={6} scope="colgroup" className="border-y border-stone/70 px-4 py-2 text-start font-normal">
                        <span className="flex items-baseline gap-3">{dayHeader(g.key)}</span>
                      </th>
                    </tr>
                    {g.orders.map((o) => (
                      <tr key={o.id} className="group relative hover:bg-sand/40">
                        <td className="px-4 py-3">
                          <Link href={`/admin/commandes/${o.id}`} className="after:absolute after:inset-0">
                            {o.ref}
                          </Link>
                          <p className="text-xs text-muted">{time(o.createdAt)}</p>
                        </td>
                        <td className="px-4 py-3">
                          {o.customer.fullName}
                          <p className="text-xs text-muted">{phone(o.customer.phone)}</p>
                        </td>
                        <td className="px-4 py-3">{o.customer.city}</td>
                        <td className="px-4 py-3 text-end tabular-nums">{items(o)}</td>
                        <td className="px-4 py-3 text-end tabular-nums">{dh(o.total)}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={o.status} />
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {pages > 1 && (
            <nav className="mt-6 flex items-center justify-between text-sm" aria-label="Pages">
              {page > 1 ? (
                <Link href={url({ page: page - 1 })} className="rounded-md border border-stone bg-white px-4 py-2 hover:border-ink">
                  ← Précédentes
                </Link>
              ) : (
                <span />
              )}
              <span className="text-muted">
                Page {page} / {pages} · {total} résultats
              </span>
              {page < pages ? (
                <Link href={url({ page: page + 1 })} className="rounded-md border border-stone bg-white px-4 py-2 hover:border-ink">
                  Suivantes →
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </>
  );
}
