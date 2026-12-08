import React, { useMemo, useState } from "react";
import { CreditCard, Search } from "lucide-react";
import {
  Panel,
  RefreshButton,
  StatusBadge,
  LoadingState,
  EmptyState,
  isSubActive,
  formatDate,
  tableClass,
  theadClass,
  tbodyClass,
  rowClass,
} from "./AdminShared";

function inferType(s) {
  const rawType = String(s.subscription_type || s.subscriptionType || "").toUpperCase();
  if (rawType) return rawType;
  const plan = String(s.plan || "").toUpperCase();
  if (plan.startsWith("VIP")) return "VIP_ROOM";
  if (plan.startsWith("UNLOCK")) return "UNLOCK_PASS";
  return "BLOCKER_PRO";
}

function typeMeta(typeKey) {
  switch (typeKey) {
    case "VIP_ROOM":
      return { label: "VIP Room", cls: "bg-[#FFFDF6] text-[#8c631c] border border-[#CF9A3F]/60" };
    case "UNLOCK_PASS":
      return { label: "Unlock Pass", cls: "bg-blue-50 text-blue-800 border border-blue-200" };
    default:
      return { label: "Broker Pro", cls: "bg-[#E7F2EA] text-[#054E1E] border border-[#054E1E]/25" };
  }
}

export const SubscriptionsTab = ({ subscriptions = [], loading, onRefresh }) => {
  const [typeFilter, setTypeFilter] = useState("ALL"); // ALL | BLOCKER_PRO | VIP_ROOM | UNLOCK_PASS
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | ACTIVE | INACTIVE
  const [search, setSearch] = useState("");

  const stats = useMemo(() => {
    const active = subscriptions.filter(isSubActive);
    const byType = { BLOCKER_PRO: 0, VIP_ROOM: 0, UNLOCK_PASS: 0 };
    subscriptions.forEach((s) => {
      const t = inferType(s);
      byType[t] = (byType[t] || 0) + 1;
    });
    return {
      total: subscriptions.length,
      activeCount: active.length,
      inactiveCount: subscriptions.length - active.length,
      byType,
    };
  }, [subscriptions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscriptions.filter((s) => {
      const t = inferType(s);
      const active = isSubActive(s);
      if (typeFilter !== "ALL" && t !== typeFilter) return false;
      if (statusFilter === "ACTIVE" && !active) return false;
      if (statusFilter === "INACTIVE" && active) return false;
      if (!q) return true;

      const hay = [
        s.subscriber_name,
        s.first_name,
        s.last_name,
        s.username,
        s.subscriber_phone,
        s.phone,
        s.email,
        s.plan,
        t,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [subscriptions, typeFilter, statusFilter, search]);

  return (
    <Panel
      icon={CreditCard}
      title={`All Subscriptions (${filtered.length} / ${subscriptions.length})`}
      subtitle="Filter active or expired Broker Pro, VIP Room, and Unlock Pass subscriptions"
      actions={<RefreshButton onClick={onRefresh} loading={loading} />}
    >
      {/* Breakdown summary strip */}
      <div className="flex flex-wrap items-center gap-3 sm:gap-5 mb-4 p-3.5 bg-brand-bg-soft rounded-[9px] text-xs sm:text-sm border border-brand-line/60">
        <span>
          <b className="text-[#054E1E]">{stats.activeCount}</b>{" "}
          <span className="text-brand-ink-soft">active</span>
        </span>
        <span className="text-brand-line">·</span>
        <span>
          <b>{stats.byType.BLOCKER_PRO || 0}</b>{" "}
          <span className="text-brand-ink-soft">Broker Pro</span>
        </span>
        <span className="text-brand-line">·</span>
        <span>
          <b>{stats.byType.VIP_ROOM || 0}</b>{" "}
          <span className="text-brand-ink-soft">VIP Room</span>
        </span>
        <span className="text-brand-line">·</span>
        <span>
          <b>{stats.byType.UNLOCK_PASS || 0}</b>{" "}
          <span className="text-brand-ink-soft">Unlock Pass</span>
        </span>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          {/* Type Filter Pills */}
          <div className="inline-flex flex-wrap rounded-[9px] border border-brand-line bg-brand-bg-soft p-0.5 gap-0.5 text-xs">
            {[
              ["ALL", `All (${stats.total})`],
              ["BLOCKER_PRO", `Broker Pro (${stats.byType.BLOCKER_PRO || 0})`],
              ["VIP_ROOM", `VIP Room (${stats.byType.VIP_ROOM || 0})`],
              ["UNLOCK_PASS", `Unlock Pass (${stats.byType.UNLOCK_PASS || 0})`],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={`px-2.5 py-1.5 rounded-[7px] font-bold cursor-pointer transition-colors ${
                  typeFilter === key
                    ? "bg-[#054E1E] text-white"
                    : "text-brand-ink-soft hover:text-brand-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Status Filter Pills */}
          <div className="inline-flex rounded-[9px] border border-brand-line bg-brand-bg-soft p-0.5 gap-0.5 text-xs">
            {[
              ["ALL", "All Statuses"],
              ["ACTIVE", `Active (${stats.activeCount})`],
              ["INACTIVE", `Inactive / Expired (${stats.inactiveCount})`],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-2.5 py-1.5 rounded-[7px] font-bold cursor-pointer transition-colors ${
                  statusFilter === key
                    ? "bg-[#CF9A3F] text-[#033715]"
                    : "text-brand-ink-soft hover:text-brand-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Search input */}
        <div className="relative w-full lg:w-64">
          <Search className="w-3.5 h-3.5 text-brand-ink-soft absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, email…"
            className="w-full h-9 pl-8 pr-3 rounded-[9px] border border-brand-line bg-white text-xs text-brand-ink focus:outline-none focus:border-[#054E1E]"
          />
        </div>
      </div>

      {loading ? (
        <LoadingState />
      ) : filtered.length > 0 ? (
        <div className="overflow-x-auto">
          <table className={`${tableClass} min-w-[820px]`}>
            <thead className={theadClass}>
              <tr>
                <th className="py-3 px-4">Subscriber</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Billing Plan</th>
                <th className="py-3 px-4">Paid (RWF)</th>
                <th className="py-3 px-4">Starts</th>
                <th className="py-3 px-4">Expires</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className={tbodyClass}>
              {filtered.map((s) => {
                const subType = inferType(s);
                const meta = typeMeta(subType);
                const active = isSubActive(s);
                const displayName =
                  s.subscriber_name ||
                  `${s.first_name || ""} ${s.last_name || ""}`.trim() ||
                  (s.username ? `@${s.username}` : "-");
                const displayPhone = s.subscriber_phone || s.phone || "";
                const displayEmail = s.email || "";
                const periodLabel =
                  (s.plan || "").toUpperCase().includes("WEEK") || s.period === "WEEK"
                    ? "Weekly"
                    : (s.plan || "").toUpperCase().includes("MONTH") || s.period === "MONTH"
                    ? "Monthly"
                    : s.plan || "-";

                return (
                  <tr key={s.id} className={rowClass}>
                    <td className="py-3 px-4 font-semibold text-brand-ink">
                      <div>{displayName}</div>
                      {displayPhone && (
                        <div className="text-xs font-mono font-normal text-brand-ink-soft">
                          {displayPhone}
                        </div>
                      )}
                      {displayEmail && (
                        <div className="text-[11px] font-normal text-brand-ink-soft">
                          {displayEmail}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${meta.cls}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs font-bold text-brand-ink">{periodLabel}</span>
                      {s.plan && (
                        <div className="text-[10px] font-mono text-brand-ink-soft uppercase">
                          {String(s.plan).replace(/BLOCKER_PRO/g, "BROKER_PRO")}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-sm font-bold text-[#054E1E] whitespace-nowrap">
                      {Number(s.amount_rwf || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-xs text-brand-ink-soft whitespace-nowrap">
                      {formatDate(s.starts_at)}
                    </td>
                    <td className="py-3 px-4 text-xs text-brand-ink-soft whitespace-nowrap">
                      {formatDate(s.expires_at)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        status={
                          active
                            ? "ACTIVE"
                            : s.status === "CANCELLED"
                            ? "CANCELLED"
                            : "EXPIRED"
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState>
          {subscriptions.length === 0
            ? "No subscriptions yet."
            : "No subscriptions match your current filters."}
        </EmptyState>
      )}
    </Panel>
  );
};