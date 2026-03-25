"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import {
  CardReasonsPie,
  CardsByMinuteBar,
  HomeAwayBar,
  PercentileRadar,
  ResultsDonut,
} from "@/components/Charts";

/* eslint-disable @typescript-eslint/no-explicit-any */

function refImage(sofascoreId: number) {
  return `https://img.sofascore.com/api/v1/referee/${sofascoreId}/image`;
}

function Stat({ label, value, sub, gold }: { label: string; value: string | number; sub?: string; gold?: boolean }) {
  return (
    <div className="bg-surface rounded-lg border border-border p-3 text-center">
      <div className="text-[10px] text-muted uppercase tracking-widest mb-1">{label}</div>
      <div className={`text-xl font-bold ${gold ? "text-gold" : "text-white"}`}>{value}</div>
      {sub && <div className="text-[11px] text-muted mt-0.5">{sub}</div>}
    </div>
  );
}

function Panel({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-surface rounded-xl border border-border p-5 ${className || ""}`}>
      <h3 className="text-xs font-semibold text-muted-strong uppercase tracking-widest mb-4">{title}</h3>
      {children}
    </div>
  );
}

function TopTeamsList({ teams, primaryKey, primaryLabel }: { teams: any[]; primaryKey: string; primaryLabel: string }) {
  if (!teams || teams.length === 0) return <div className="text-muted text-sm py-3">Not enough data</div>;
  return (
    <div className="space-y-1.5">
      {teams.map((team, i) => (
        <div key={`${team.team}-${i}`} className="flex items-center justify-between py-2 px-3 rounded-lg bg-surface-light border border-border">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-5 h-5 rounded-full bg-gold-dim text-gold text-[10px] font-bold flex items-center justify-center shrink-0">{i + 1}</span>
            <span className="text-white text-sm truncate">{team.team}</span>
          </div>
          <div className="shrink-0 ml-3 text-right">
            <span className="text-sm text-gold font-semibold">{team[primaryKey]}</span>
            <span className="text-[11px] text-muted ml-1.5">{primaryLabel} / {team.matches}m</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function PctBar({ label, value, pct }: { label: string; value: string; pct: number }) {
  const p = Math.round(pct * 100);
  return (
    <div className="mb-3.5">
      <div className="flex justify-between text-sm mb-1">
        <span className="text-muted-strong">{label}</span>
        <span className="text-white font-medium">{value} <span className="text-gold text-[11px]">P{p}</span></span>
      </div>
      <div className="w-full h-1.5 bg-surface-light rounded-full overflow-hidden">
        <div className="h-full rounded-full bg-gold/70 transition-all duration-700" style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}

export default function RefereePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/referees/${id}`)
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted">Loading...</div>;
  if (!data || data.error) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="text-xl text-white mb-3">Referee not found</div>
        <Link href="/" className="text-gold text-sm hover:underline">Back to list</Link>
      </div>
    </div>
  );

  const {
    referee: ref, homeAway, resultsDist, cardReasons, cardsByMinute,
    homeAwayAvg, percentiles, recentMatches, goalStats, varBreakdown,
    topWinningTeams, topLosingTeams, topLessCardsTeams, topMoreCardsTeams,
    topPenaltyAwardedTeams, topPenaltyConcededTeams,
  } = data;

  const resultsData = [
    { name: "Home Win", value: Number(resultsDist.find((r: any) => r.result === "home_win")?.count || 0), color: "#facc15" },
    { name: "Draw", value: Number(resultsDist.find((r: any) => r.result === "draw")?.count || 0), color: "#555" },
    { name: "Away Win", value: Number(resultsDist.find((r: any) => r.result === "away_win")?.count || 0), color: "#3b82f6" },
  ];
  const homeAwayData = [
    { label: "Yellow Cards", home: Number(homeAway.home_yellows || 0), away: Number(homeAway.away_yellows || 0) },
    { label: "Red Cards", home: Number(homeAway.home_reds || 0), away: Number(homeAway.away_reds || 0) },
    { label: "Penalties", home: Number(homeAway.home_penalties || 0), away: Number(homeAway.away_penalties || 0) },
  ];
  const radarData = percentiles ? [
    { stat: "Yellows/M", percentile: Math.round(percentiles.yellows_pm_pct * 100) },
    { stat: "Reds/M", percentile: Math.round(percentiles.reds_pm_pct * 100) },
    { stat: "Cards/M", percentile: Math.round(percentiles.cards_pm_pct * 100) },
    { stat: "Penalties/M", percentile: Math.round(percentiles.pens_pm_pct * 100) },
    { stat: "VAR/M", percentile: Math.round(percentiles.var_pm_pct * 100) },
  ] : [];

  const totalCards = Number(ref.yellow_cards) + Number(ref.red_cards) + Number(ref.yellow_red_cards);
  const cardsPerMatch = Number(ref.matches) > 0 ? (totalCards / Number(ref.matches)).toFixed(2) : "0";
  const foulsPerMatch = cardReasons.length > 0
    ? (Number(cardReasons.find((c: any) => c.reason === "Foul")?.count || 0) / Number(ref.matches)).toFixed(2)
    : "0";

  return (
    <div className="min-h-screen">
      {/* Nav */}
      <nav className="bg-surface/80 backdrop-blur-md border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="text-xl font-black tracking-tight text-gold gold-glow">RefStats</Link>
          <Link href="/" className="text-[10px] text-muted hover:text-white transition-colors tracking-[0.2em] uppercase">All Referees</Link>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 pt-8 pb-16">
        {/* Hero */}
        <div className="bg-surface rounded-xl border border-border p-6 mb-6">
          <div className="flex items-center gap-5">
            <img
              src={refImage(ref.sofascore_id)}
              alt={ref.name}
              className="w-20 h-20 rounded-full object-cover border-2 border-border bg-surface-light"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
            <div>
              <h1 className="text-3xl font-black text-white tracking-tight">{ref.name}</h1>
              <p className="text-sm text-muted mt-0.5">{ref.country}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                {[
                  [`${ref.matches} matches`, true],
                  [`${totalCards} cards`, false],
                  [`${ref.penalties} penalties`, false],
                  [`${ref.var_reviews} VAR`, false],
                ].map(([text, isGold], i) => (
                  <span key={i} className={`px-2.5 py-1 rounded-md text-[11px] font-medium border ${
                    isGold ? "bg-gold-dim text-gold border-gold/20" : "bg-surface-light text-muted-strong border-border"
                  }`}>{text as string}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Key stats */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 mb-6">
          <Stat label="Matches" value={ref.matches} gold />
          <Stat label="YC/M" value={Number(ref.yellows_per_match).toFixed(2)} sub={`${ref.yellow_cards} total`} />
          <Stat label="RC/M" value={Number(ref.reds_per_match).toFixed(2)} sub={`${ref.red_cards} total`} />
          <Stat label="Cards/M" value={cardsPerMatch} sub={`${totalCards} total`} />
          <Stat label="Fouls/M" value={foulsPerMatch} sub="card-worthy" />
          <Stat label="Pen/M" value={Number(ref.penalties_per_match).toFixed(2)} sub={`${ref.penalties} total`} />
        </div>

        {/* Results + Home/Away */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-3">
          <Panel title="Match Results">
            <ResultsDonut data={resultsData} />
            <div className="grid grid-cols-3 gap-3 mt-3 text-center">
              <div><div className="text-lg font-bold text-gold">{homeAwayAvg?.home_win_pct || 0}%</div><div className="text-[10px] text-muted uppercase">Home</div></div>
              <div><div className="text-lg font-bold text-muted-strong">{homeAwayAvg?.draw_pct || 0}%</div><div className="text-[10px] text-muted uppercase">Draw</div></div>
              <div><div className="text-lg font-bold text-blue">{homeAwayAvg?.away_win_pct || 0}%</div><div className="text-[10px] text-muted uppercase">Away</div></div>
            </div>
          </Panel>
          <Panel title="Home vs Away">
            <HomeAwayBar data={homeAwayData} />
            <div className="grid grid-cols-2 gap-3 mt-3 text-center text-sm">
              <div><span className="text-white font-medium">{homeAwayAvg?.avg_home_yellows ?? "-"}</span> <span className="text-muted text-xs">home YC/m</span></div>
              <div><span className="text-white font-medium">{homeAwayAvg?.avg_away_yellows ?? "-"}</span> <span className="text-muted text-xs">away YC/m</span></div>
              <div><span className="text-white font-medium">{homeAwayAvg?.avg_home_goals ?? "-"}</span> <span className="text-muted text-xs">home G/m</span></div>
              <div><span className="text-white font-medium">{homeAwayAvg?.avg_away_goals ?? "-"}</span> <span className="text-muted text-xs">away G/m</span></div>
            </div>
          </Panel>
        </div>

        {/* Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-3">
          <Panel title="Card Reasons">
            {cardReasons.length > 0 ? <CardReasonsPie data={cardReasons.map((c: any) => ({ reason: c.reason, count: Number(c.count) }))} /> : <div className="text-muted py-6 text-center text-sm">No data</div>}
          </Panel>
          <Panel title="Cards by Minute">
            {cardsByMinute.length > 0 ? <CardsByMinuteBar data={cardsByMinute.map((c: any) => ({ bucket: c.bucket, count: Number(c.count) }))} /> : <div className="text-muted py-6 text-center text-sm">No data</div>}
          </Panel>
        </div>

        {/* Percentiles */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-3">
          <Panel title="Percentile Rankings">
            {percentiles ? (
              <>
                <PctBar label="Yellows/Match" value={Number(ref.yellows_per_match).toFixed(2)} pct={percentiles.yellows_pm_pct} />
                <PctBar label="Reds/Match" value={Number(ref.reds_per_match).toFixed(2)} pct={percentiles.reds_pm_pct} />
                <PctBar label="Cards/Match" value={cardsPerMatch} pct={percentiles.cards_pm_pct} />
                <PctBar label="Penalties/Match" value={Number(ref.penalties_per_match).toFixed(2)} pct={percentiles.pens_pm_pct} />
                <PctBar label="VAR/Match" value={(Number(ref.var_reviews) / Math.max(1, Number(ref.matches))).toFixed(2)} pct={percentiles.var_pm_pct} />
                <PctBar label="Experience" value={`${ref.matches}m`} pct={percentiles.matches_pct} />
              </>
            ) : <div className="text-muted py-6 text-center text-sm">Min 3 matches required</div>}
          </Panel>
          <Panel title="Radar Profile">
            {radarData.length > 0 ? <PercentileRadar data={radarData} /> : <div className="text-muted py-6 text-center text-sm">Not enough data</div>}
          </Panel>
        </div>

        {/* VAR + Goals */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-3">
          <Panel title="VAR Decisions">
            {varBreakdown.length > 0 ? (
              <div className="space-y-1.5">
                {varBreakdown.map((v: any, i: number) => (
                  <div key={i} className="flex items-center justify-between py-2 px-3 rounded-lg bg-surface-light border border-border">
                    <div className="text-sm flex items-center gap-2">
                      <span className="text-white">{v.var_decision}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${v.var_outcome === "overturned" ? "bg-danger/15 text-danger" : "bg-success/15 text-success"}`}>{v.var_outcome}</span>
                    </div>
                    <span className="text-white font-semibold text-sm">{v.count}</span>
                  </div>
                ))}
                <div className="text-[11px] text-muted pt-2">{ref.var_reviews} reviews / {ref.var_overturns} overturns</div>
              </div>
            ) : <div className="text-muted py-6 text-center text-sm">No VAR data</div>}
          </Panel>
          <Panel title="Goals">
            <div className="grid grid-cols-2 gap-2.5 mb-3">
              <div className="bg-surface-light rounded-lg border border-border p-3 text-center">
                <div className="text-2xl font-bold text-white">{goalStats?.total_goals || 0}</div>
                <div className="text-[10px] text-muted uppercase tracking-wider mt-0.5">Total Goals</div>
              </div>
              <div className="bg-surface-light rounded-lg border border-border p-3 text-center">
                <div className="text-2xl font-bold text-white">{goalStats?.penalty_goals || 0}</div>
                <div className="text-[10px] text-muted uppercase tracking-wider mt-0.5">Penalty Goals</div>
              </div>
            </div>
            <div className="text-center py-2">
              <div className="text-2xl font-bold text-gold">{Number(ref.matches) > 0 ? (Number(goalStats?.total_goals || 0) / Number(ref.matches)).toFixed(2) : 0}</div>
              <div className="text-[10px] text-muted uppercase tracking-wider mt-0.5">Goals/Match</div>
            </div>
            {homeAwayAvg && (
              <div className="grid grid-cols-2 gap-2.5 mt-3 text-center text-sm">
                <div className="bg-surface-light rounded-lg border border-border p-2">
                  <div className="text-white font-medium">{homeAwayAvg.avg_goals_per_match}</div><div className="text-[10px] text-muted">Total G/M</div>
                </div>
                <div className="bg-surface-light rounded-lg border border-border p-2">
                  <div className="text-white font-medium">{homeAwayAvg.avg_home_goals} - {homeAwayAvg.avg_away_goals}</div><div className="text-[10px] text-muted">Home - Away</div>
                </div>
              </div>
            )}
          </Panel>
        </div>

        {/* Team trends */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-3">
          <Panel title="Most Wins Under This Referee"><TopTeamsList teams={topWinningTeams || []} primaryKey="wins" primaryLabel="wins" /></Panel>
          <Panel title="Most Losses Under This Referee"><TopTeamsList teams={topLosingTeams || []} primaryKey="losses" primaryLabel="losses" /></Panel>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-3">
          <Panel title="Fewest Cards (avg/match)"><TopTeamsList teams={topLessCardsTeams || []} primaryKey="avg_cards" primaryLabel="cards/m" /></Panel>
          <Panel title="Most Cards (avg/match)"><TopTeamsList teams={topMoreCardsTeams || []} primaryKey="avg_cards" primaryLabel="cards/m" /></Panel>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-3">
          <Panel title="Most Penalties Awarded"><TopTeamsList teams={topPenaltyAwardedTeams || []} primaryKey="penalties_awarded" primaryLabel="awarded" /></Panel>
          <Panel title="Most Penalties Conceded"><TopTeamsList teams={topPenaltyConcededTeams || []} primaryKey="penalties_conceded" primaryLabel="conceded" /></Panel>
        </div>

        {/* Matches */}
        <Panel title="Match History" className="mb-3">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  {["Date", "Rd", "Match", "Score", "YC", "RC", "Pen"].map((h, i) => (
                    <th key={h} className={`pb-2.5 text-[10px] text-muted font-medium uppercase tracking-widest ${i >= 3 ? "text-center" : ""}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentMatches.map((m: any) => (
                  <tr key={m.id} className="border-b border-border/40 hover:bg-surface-light/50 transition-colors">
                    <td className="py-2.5 text-muted text-xs">{new Date(m.match_date).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}</td>
                    <td className="py-2.5 text-muted text-xs">{m.round}</td>
                    <td className="py-2.5 text-white text-xs">{m.home_team} <span className="text-muted">v</span> {m.away_team}</td>
                    <td className="py-2.5 text-center text-white text-xs font-semibold">{m.home_score}-{m.away_score}</td>
                    <td className="py-2.5 text-center text-warning text-xs font-medium">{m.yellows}</td>
                    <td className="py-2.5 text-center text-xs font-medium">{Number(m.reds) > 0 ? <span className="text-danger">{m.reds}</span> : <span className="text-muted">0</span>}</td>
                    <td className="py-2.5 text-center text-xs font-medium">{Number(m.penalties_given) > 0 ? <span className="text-gold">{m.penalties_given}</span> : <span className="text-muted">0</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </main>
    </div>
  );
}
