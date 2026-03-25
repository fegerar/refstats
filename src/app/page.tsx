"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

function refImage(sofascoreId: number) {
  return `https://img.sofascore.com/api/v1/referee/${sofascoreId}/image`;
}

interface Referee {
  id: number;
  sofascore_id: number;
  name: string;
  country: string;
  matches: number;
  yellow_cards: number;
  red_cards: number;
  yellows_per_match: number;
  reds_per_match: number;
  penalties: number;
  var_reviews: number;
}

type SortKey = "name" | "matches" | "yellows_per_match" | "reds_per_match" | "cards_per_match";

export default function Home() {
  const [referees, setReferees] = useState<Referee[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("matches");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [loading, setLoading] = useState(true);

  const fetchReferees = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ q: search, sort, order });
    const res = await fetch(`/api/referees?${params}`);
    const data = await res.json();
    setReferees(data);
    setLoading(false);
  }, [search, sort, order]);

  useEffect(() => {
    const timeout = setTimeout(fetchReferees, 200);
    return () => clearTimeout(timeout);
  }, [fetchReferees]);

  const toggleSort = (key: SortKey) => {
    if (sort === key) {
      setOrder(order === "asc" ? "desc" : "asc");
    } else {
      setSort(key);
      setOrder(key === "name" ? "asc" : "desc");
    }
  };

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sort !== col) return <span className="ml-1 opacity-30">{"\u2195"}</span>;
    return <span className="ml-1 text-gold">{order === "asc" ? "\u25B2" : "\u25BC"}</span>;
  };

  return (
    <div className="min-h-screen">
      {/* Nav */}
      <nav className="bg-surface/80 backdrop-blur-md border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="text-xl font-black tracking-tight text-gold gold-glow">RefStats</Link>
          <span className="text-[10px] text-muted tracking-[0.2em] uppercase hidden sm:block">Serie A Referee Analytics</span>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 pt-10 pb-16">
        {/* Search */}
        <div className="max-w-md mb-8">
          <div className="relative">
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search referees..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-surface border border-border rounded-lg pl-10 pr-4 py-2.5 text-sm text-white placeholder-muted focus:outline-none focus:border-gold/40 transition-colors"
            />
          </div>
        </div>

        {/* Sort pills */}
        <div className="flex flex-wrap gap-1.5 mb-5">
          {([
            ["matches", "Matches"],
            ["yellows_per_match", "Yellows/M"],
            ["reds_per_match", "Reds/M"],
            ["cards_per_match", "Cards/M"],
            ["name", "Name"],
          ] as [SortKey, string][]).map(([key, label]) => (
            <button
              key={key}
              onClick={() => toggleSort(key)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                sort === key
                  ? "bg-gold/15 text-gold border border-gold/25"
                  : "bg-surface text-muted-strong border border-border hover:border-border-light hover:text-white"
              }`}
            >
              {label}<SortIcon col={key} />
            </button>
          ))}
        </div>

        {/* Table */}
        {loading ? (
          <div className="text-center py-20 text-muted">Loading...</div>
        ) : referees.length === 0 ? (
          <div className="text-center py-20 text-muted">No referees found.</div>
        ) : (
          <div className="bg-surface rounded-xl border border-border overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="px-5 py-3 text-[10px] text-muted font-medium uppercase tracking-widest">Referee</th>
                  <th className="px-3 py-3 text-[10px] text-muted font-medium uppercase tracking-widest text-center">M</th>
                  <th className="px-3 py-3 text-[10px] text-muted font-medium uppercase tracking-widest text-center">YC/M</th>
                  <th className="px-3 py-3 text-[10px] text-muted font-medium uppercase tracking-widest text-center">RC/M</th>
                  <th className="px-3 py-3 text-[10px] text-muted font-medium uppercase tracking-widest text-center">Cards/M</th>
                  <th className="px-3 py-3 text-[10px] text-muted font-medium uppercase tracking-widest text-center">Pen</th>
                  <th className="px-3 py-3 text-[10px] text-muted font-medium uppercase tracking-widest text-center">VAR</th>
                </tr>
              </thead>
              <tbody>
                {referees.map((ref, i) => (
                  <tr
                    key={ref.id}
                    className={`border-b border-border/50 hover:bg-surface-light transition-colors ${i % 2 === 0 ? "" : "bg-white/[0.01]"}`}
                  >
                    <td className="px-5 py-3">
                      <Link href={`/referee/${ref.id}`} className="flex items-center gap-3 group">
                        <img
                          src={refImage(ref.sofascore_id)}
                          alt={ref.name}
                          className="w-8 h-8 rounded-full object-cover bg-surface-light shrink-0 border border-border"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = "none";
                            (e.target as HTMLImageElement).nextElementSibling!.classList.remove("hidden");
                          }}
                        />
                        <div className="w-8 h-8 rounded-full bg-gold-dim items-center justify-center text-gold text-xs font-bold shrink-0 hidden border border-gold/20">
                          {ref.name.split(" ").map(n => n[0]).join("")}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-white group-hover:text-gold transition-colors">{ref.name}</div>
                          <div className="text-[11px] text-muted">{ref.country}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-center text-sm text-white font-medium">{ref.matches}</td>
                    <td className="px-3 py-3 text-center text-sm text-warning font-medium">{Number(ref.yellows_per_match).toFixed(2)}</td>
                    <td className="px-3 py-3 text-center text-sm text-danger font-medium">{Number(ref.reds_per_match).toFixed(2)}</td>
                    <td className="px-3 py-3 text-center text-sm text-white">{(Number(ref.yellows_per_match) + Number(ref.reds_per_match)).toFixed(2)}</td>
                    <td className="px-3 py-3 text-center text-sm text-muted-strong">{ref.penalties}</td>
                    <td className="px-3 py-3 text-center text-sm text-muted-strong">{ref.var_reviews}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
