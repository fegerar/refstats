import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const refId = Number(id);

  // Basic info + career stats
  const { rows: [referee] } = await pool.query(
    `SELECT
       r.id, r.sofascore_id, r.name, r.country,
       COALESCE(cs.total_matches, 0) AS matches,
       COALESCE(cs.total_yellows, 0) AS yellow_cards,
       COALESCE(cs.total_reds, 0) AS red_cards,
       COALESCE(cs.total_yellow_reds, 0) AS yellow_red_cards,
       COALESCE(cs.yellows_per_match, 0) AS yellows_per_match,
       COALESCE(cs.reds_per_match, 0) AS reds_per_match,
       COALESCE(cs.total_penalties, 0) AS penalties,
       COALESCE(cs.penalties_per_match, 0) AS penalties_per_match,
       COALESCE(cs.total_var_reviews, 0) AS var_reviews,
       COALESCE(cs.total_var_overturns, 0) AS var_overturns,
       COALESCE(cs.total_dissent_yellows, 0) AS dissent_yellows,
       COALESCE(cs.total_var_penalty_awards, 0) AS var_penalty_awards
     FROM referees r
     LEFT JOIN referee_career_stats cs ON cs.id = r.id
     WHERE r.id = $1`,
    [refId]
  );

  if (!referee) {
    return NextResponse.json({ error: "Referee not found" }, { status: 404 });
  }

  // Derive penalty totals from incidents to avoid stale aggregate values
  const { rows: [penaltyStats] } = await pool.query(
    `SELECT
       COUNT(*) FILTER (
         WHERE i.incident_type IN ('penalty', 'inGamePenalty')
            OR (i.incident_type = 'goal' AND i.is_penalty_goal = true)
       ) AS penalties,
       COUNT(*) FILTER (
         WHERE i.team_side = 'home'
           AND (
             i.incident_type IN ('penalty', 'inGamePenalty')
             OR (i.incident_type = 'goal' AND i.is_penalty_goal = true)
           )
       ) AS home_penalties,
       COUNT(*) FILTER (
         WHERE i.team_side = 'away'
           AND (
             i.incident_type IN ('penalty', 'inGamePenalty')
             OR (i.incident_type = 'goal' AND i.is_penalty_goal = true)
           )
       ) AS away_penalties,
       ROUND(
         (
           COUNT(*) FILTER (
             WHERE i.incident_type IN ('penalty', 'inGamePenalty')
                OR (i.incident_type = 'goal' AND i.is_penalty_goal = true)
           )
         )::numeric / NULLIF(COUNT(DISTINCT m.id), 0),
         2
       ) AS penalties_per_match
     FROM matches m
     LEFT JOIN incidents i ON i.match_id = m.id
     WHERE m.referee_id = $1 AND m.status = 'finished'`,
    [refId]
  );

  const refereeWithDerivedPenalties = {
    ...referee,
    penalties: penaltyStats?.penalties ?? referee.penalties,
    penalties_per_match:
      penaltyStats?.penalties_per_match ?? referee.penalties_per_match,
  };

  // Home/Away breakdown
  const { rows: [homeAway] } = await pool.query(
    `SELECT
       SUM(home_yellow_cards) AS home_yellows,
       SUM(away_yellow_cards) AS away_yellows,
       SUM(home_red_cards) AS home_reds,
       SUM(away_red_cards) AS away_reds,
       SUM(home_penalties) AS home_penalties,
       SUM(away_penalties) AS away_penalties,
       SUM(matches_count) AS total_matches
     FROM referee_season_stats
     WHERE referee_id = $1`,
    [refId]
  );

  const homeAwayWithDerivedPenalties = {
    ...(homeAway || {}),
    home_penalties: penaltyStats?.home_penalties ?? homeAway?.home_penalties,
    away_penalties: penaltyStats?.away_penalties ?? homeAway?.away_penalties,
  };

  // Match results distribution (home wins, draws, away wins)
  const { rows: resultsDist } = await pool.query(
    `SELECT
       CASE
         WHEN home_score > away_score THEN 'home_win'
         WHEN home_score = away_score THEN 'draw'
         ELSE 'away_win'
       END AS result,
       COUNT(*) AS count
     FROM matches
     WHERE referee_id = $1 AND status = 'finished'
     GROUP BY result`,
    [refId]
  );

  // Card reasons breakdown
  const { rows: cardReasons } = await pool.query(
    `SELECT
       COALESCE(NULLIF(i.card_reason, ''), 'Unknown') AS reason,
       COUNT(*) AS count
     FROM incidents i
     JOIN matches m ON m.id = i.match_id
     WHERE m.referee_id = $1 AND i.incident_type = 'card'
     GROUP BY reason
     ORDER BY count DESC`,
    [refId]
  );

  // Card reasons by home/away
  const { rows: cardReasonsByTeam } = await pool.query(
    `SELECT
       COALESCE(NULLIF(i.card_reason, ''), 'Unknown') AS reason,
       i.team_side,
       COUNT(*) AS count
     FROM incidents i
     JOIN matches m ON m.id = i.match_id
     WHERE m.referee_id = $1 AND i.incident_type = 'card'
     GROUP BY reason, i.team_side
     ORDER BY count DESC`,
    [refId]
  );

  // Cards by minute distribution (buckets of 15 minutes)
  const { rows: cardsByMinute } = await pool.query(
    `SELECT
       CASE
         WHEN minute <= 15 THEN '1-15'
         WHEN minute <= 30 THEN '16-30'
         WHEN minute <= 45 THEN '31-45'
         WHEN minute <= 60 THEN '46-60'
         WHEN minute <= 75 THEN '61-75'
         WHEN minute <= 90 THEN '76-90'
         ELSE '90+'
       END AS bucket,
       COUNT(*) AS count
     FROM incidents i
     JOIN matches m ON m.id = i.match_id
     WHERE m.referee_id = $1 AND i.incident_type = 'card' AND i.minute IS NOT NULL
     GROUP BY bucket
     ORDER BY MIN(minute)`,
    [refId]
  );

  // Home/Away stats per match (yellow cards avg for home and away teams)
  const { rows: [homeAwayAvg] } = await pool.query(
    `SELECT
       ROUND(AVG(home_yc)::numeric, 2) AS avg_home_yellows,
       ROUND(AVG(away_yc)::numeric, 2) AS avg_away_yellows,
       ROUND(AVG(home_rc)::numeric, 2) AS avg_home_reds,
       ROUND(AVG(away_rc)::numeric, 2) AS avg_away_reds,
       ROUND(AVG(CASE WHEN home_score > away_score THEN 1 ELSE 0 END)::numeric * 100, 1) AS home_win_pct,
       ROUND(AVG(CASE WHEN home_score = away_score THEN 1 ELSE 0 END)::numeric * 100, 1) AS draw_pct,
       ROUND(AVG(CASE WHEN home_score < away_score THEN 1 ELSE 0 END)::numeric * 100, 1) AS away_win_pct,
       ROUND(AVG(home_score + away_score)::numeric, 2) AS avg_goals_per_match,
       ROUND(AVG(home_score)::numeric, 2) AS avg_home_goals,
       ROUND(AVG(away_score)::numeric, 2) AS avg_away_goals
     FROM (
       SELECT
         m.id,
         m.home_score,
         m.away_score,
         COUNT(*) FILTER (WHERE i.incident_type = 'card' AND i.card_type IN ('yellow','yellowRed') AND i.team_side = 'home') AS home_yc,
         COUNT(*) FILTER (WHERE i.incident_type = 'card' AND i.card_type IN ('yellow','yellowRed') AND i.team_side = 'away') AS away_yc,
         COUNT(*) FILTER (WHERE i.incident_type = 'card' AND i.card_type = 'red' AND i.team_side = 'home') AS home_rc,
         COUNT(*) FILTER (WHERE i.incident_type = 'card' AND i.card_type = 'red' AND i.team_side = 'away') AS away_rc
       FROM matches m
       LEFT JOIN incidents i ON i.match_id = m.id
       WHERE m.referee_id = $1 AND m.status = 'finished'
       GROUP BY m.id, m.home_score, m.away_score
     ) sub`,
    [refId]
  );

  // Percentile rankings compared to all referees
  const { rows: percentiles } = await pool.query(
    `WITH penalties AS (
       SELECT
         m.referee_id AS id,
         (
           COUNT(*) FILTER (
             WHERE i.incident_type IN ('penalty', 'inGamePenalty')
                OR (i.incident_type = 'goal' AND i.is_penalty_goal = true)
           )
         )::numeric / NULLIF(COUNT(DISTINCT m.id), 0) AS pens_pm
       FROM matches m
       LEFT JOIN incidents i ON i.match_id = m.id
       WHERE m.status = 'finished' AND m.referee_id IS NOT NULL
       GROUP BY m.referee_id
     ),
     career AS (
       SELECT
         r.id,
         COALESCE(cs.total_matches, 0) AS matches,
         COALESCE(cs.yellows_per_match, 0) AS yellows_pm,
         COALESCE(cs.reds_per_match, 0) AS reds_pm,
         COALESCE(cs.yellows_per_match, 0) + COALESCE(cs.reds_per_match, 0) AS cards_pm,
         COALESCE(p.pens_pm, 0) AS pens_pm,
         CASE WHEN COALESCE(cs.total_matches, 0) > 0
           THEN COALESCE(cs.total_var_reviews, 0)::numeric / cs.total_matches
           ELSE 0 END AS var_pm,
         CASE WHEN COALESCE(cs.total_yellows, 0) > 0
           THEN COALESCE(cs.total_dissent_yellows, 0)::numeric / cs.total_yellows * 100
           ELSE 0 END AS dissent_pct
       FROM referees r
       LEFT JOIN referee_career_stats cs ON cs.id = r.id
       LEFT JOIN penalties p ON p.id = r.id
       WHERE COALESCE(cs.total_matches, 0) >= 3
     ),
     ranked AS (
       SELECT
         id,
         PERCENT_RANK() OVER (ORDER BY yellows_pm) AS yellows_pm_pct,
         PERCENT_RANK() OVER (ORDER BY reds_pm) AS reds_pm_pct,
         PERCENT_RANK() OVER (ORDER BY cards_pm) AS cards_pm_pct,
         PERCENT_RANK() OVER (ORDER BY pens_pm) AS pens_pm_pct,
         PERCENT_RANK() OVER (ORDER BY var_pm) AS var_pm_pct,
         PERCENT_RANK() OVER (ORDER BY dissent_pct) AS dissent_pct_pct,
         PERCENT_RANK() OVER (ORDER BY matches) AS matches_pct
       FROM career
     )
     SELECT * FROM ranked WHERE id = $1`,
    [refId]
  );

  // Recent matches
  const { rows: recentMatches } = await pool.query(
    `SELECT
       m.id,
       m.home_team,
       m.away_team,
       m.home_score,
       m.away_score,
       m.match_date,
       m.round,
       (SELECT COUNT(*) FROM incidents i WHERE i.match_id = m.id AND i.incident_type = 'card' AND i.card_type = 'yellow') AS yellows,
       (SELECT COUNT(*) FROM incidents i WHERE i.match_id = m.id AND i.incident_type = 'card' AND i.card_type IN ('red', 'yellowRed')) AS reds,
       (SELECT COUNT(*)
        FROM incidents i
        WHERE i.match_id = m.id
          AND (
            i.incident_type IN ('penalty', 'inGamePenalty')
            OR (i.incident_type = 'goal' AND i.is_penalty_goal = true)
          )) AS penalties_given
     FROM matches m
     WHERE m.referee_id = $1 AND m.status = 'finished'
     ORDER BY m.match_date DESC
     LIMIT 50`,
    [refId]
  );

  // Goals stats
  const { rows: [goalStats] } = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE i.incident_type = 'goal' AND NOT i.is_own_goal) AS total_goals,
       COUNT(*) FILTER (WHERE i.incident_type = 'goal' AND i.is_penalty_goal) AS penalty_goals
     FROM incidents i
     JOIN matches m ON m.id = i.match_id
     WHERE m.referee_id = $1`,
    [refId]
  );

  // VAR breakdown
  const { rows: varBreakdown } = await pool.query(
    `SELECT
       var_decision,
       var_outcome,
       COUNT(*) AS count
     FROM incidents i
     JOIN matches m ON m.id = i.match_id
     WHERE m.referee_id = $1 AND i.incident_type = 'varDecision'
     GROUP BY var_decision, var_outcome
     ORDER BY count DESC`,
    [refId]
  );

  // Teams with most wins under this referee (team perspective across home/away)
  const { rows: topWinningTeams } = await pool.query(
    `WITH team_matches AS (
       SELECT
         m.id,
         m.home_team AS team,
         CASE
           WHEN m.home_score > m.away_score THEN 1
           ELSE 0
         END AS is_win
       FROM matches m
       WHERE m.referee_id = $1 AND m.status = 'finished'
       UNION ALL
       SELECT
         m.id,
         m.away_team AS team,
         CASE
           WHEN m.away_score > m.home_score THEN 1
           ELSE 0
         END AS is_win
       FROM matches m
       WHERE m.referee_id = $1 AND m.status = 'finished'
     )
     SELECT
       team,
       COUNT(*) FILTER (WHERE is_win = 1) AS wins,
       COUNT(*) AS matches
     FROM team_matches
     GROUP BY team
     HAVING COUNT(*) FILTER (WHERE is_win = 1) > 0
     ORDER BY wins DESC, matches DESC, team ASC
     LIMIT 3`,
    [refId]
  );

  // Teams with most losses under this referee (team perspective across home/away)
  const { rows: topLosingTeams } = await pool.query(
    `WITH team_matches AS (
       SELECT
         m.id,
         m.home_team AS team,
         CASE
           WHEN m.home_score < m.away_score THEN 1
           ELSE 0
         END AS is_loss
       FROM matches m
       WHERE m.referee_id = $1 AND m.status = 'finished'
       UNION ALL
       SELECT
         m.id,
         m.away_team AS team,
         CASE
           WHEN m.away_score < m.home_score THEN 1
           ELSE 0
         END AS is_loss
       FROM matches m
       WHERE m.referee_id = $1 AND m.status = 'finished'
     )
     SELECT
       team,
       COUNT(*) FILTER (WHERE is_loss = 1) AS losses,
       COUNT(*) AS matches
     FROM team_matches
     GROUP BY team
     HAVING COUNT(*) FILTER (WHERE is_loss = 1) > 0
     ORDER BY losses DESC, matches DESC, team ASC
     LIMIT 3`,
    [refId]
  );

  // Teams receiving fewer cards under this referee (avg cards per match, min 2 matches)
  const { rows: topLessCardsTeams } = await pool.query(
    `WITH team_matches AS (
       SELECT m.id AS match_id, m.home_team AS team, 'home'::text AS side
       FROM matches m
       WHERE m.referee_id = $1 AND m.status = 'finished'
       UNION ALL
       SELECT m.id AS match_id, m.away_team AS team, 'away'::text AS side
       FROM matches m
       WHERE m.referee_id = $1 AND m.status = 'finished'
     ),
     team_cards AS (
       SELECT
         tm.team,
         tm.match_id,
         COUNT(*) FILTER (
           WHERE i.incident_type = 'card'
             AND i.team_side = tm.side
             AND i.card_type IN ('yellow', 'red', 'yellowRed')
         ) AS cards_in_match
       FROM team_matches tm
       LEFT JOIN incidents i ON i.match_id = tm.match_id
       GROUP BY tm.team, tm.match_id
     )
     SELECT
       team,
       ROUND(AVG(cards_in_match)::numeric, 2) AS avg_cards,
       SUM(cards_in_match) AS total_cards,
       COUNT(*) AS matches
     FROM team_cards
     GROUP BY team
     HAVING COUNT(*) >= 2
     ORDER BY avg_cards ASC, matches DESC, team ASC
     LIMIT 3`,
    [refId]
  );

  // Teams receiving more cards under this referee (avg cards per match, min 2 matches)
  const { rows: topMoreCardsTeams } = await pool.query(
    `WITH team_matches AS (
       SELECT m.id AS match_id, m.home_team AS team, 'home'::text AS side
       FROM matches m
       WHERE m.referee_id = $1 AND m.status = 'finished'
       UNION ALL
       SELECT m.id AS match_id, m.away_team AS team, 'away'::text AS side
       FROM matches m
       WHERE m.referee_id = $1 AND m.status = 'finished'
     ),
     team_cards AS (
       SELECT
         tm.team,
         tm.match_id,
         COUNT(*) FILTER (
           WHERE i.incident_type = 'card'
             AND i.team_side = tm.side
             AND i.card_type IN ('yellow', 'red', 'yellowRed')
         ) AS cards_in_match
       FROM team_matches tm
       LEFT JOIN incidents i ON i.match_id = tm.match_id
       GROUP BY tm.team, tm.match_id
     )
     SELECT
       team,
       ROUND(AVG(cards_in_match)::numeric, 2) AS avg_cards,
       SUM(cards_in_match) AS total_cards,
       COUNT(*) AS matches
     FROM team_cards
     GROUP BY team
     HAVING COUNT(*) >= 2
     ORDER BY avg_cards DESC, matches DESC, team ASC
     LIMIT 3`,
    [refId]
  );

  // Teams awarded the most penalties under this referee
  const { rows: topPenaltyAwardedTeams } = await pool.query(
    `WITH team_matches AS (
       SELECT m.home_team AS team
       FROM matches m
       WHERE m.referee_id = $1 AND m.status = 'finished'
       UNION ALL
       SELECT m.away_team AS team
       FROM matches m
       WHERE m.referee_id = $1 AND m.status = 'finished'
     ),
     team_matches_agg AS (
       SELECT team, COUNT(*) AS matches
       FROM team_matches
       GROUP BY team
     ),
     penalty_awarded AS (
       SELECT
         CASE
           WHEN i.team_side = 'home' THEN m.home_team
           WHEN i.team_side = 'away' THEN m.away_team
           ELSE NULL
         END AS team
       FROM matches m
       JOIN incidents i ON i.match_id = m.id
       WHERE m.referee_id = $1
         AND m.status = 'finished'
         AND i.team_side IN ('home', 'away')
         AND (
           i.incident_type IN ('penalty', 'inGamePenalty')
           OR (i.incident_type = 'goal' AND i.is_penalty_goal = true)
         )
     ),
     penalty_awarded_agg AS (
       SELECT team, COUNT(*) AS penalties_awarded
       FROM penalty_awarded
       WHERE team IS NOT NULL
       GROUP BY team
     )
     SELECT
       p.team,
       p.penalties_awarded,
       tm.matches
     FROM penalty_awarded_agg p
     JOIN team_matches_agg tm ON tm.team = p.team
     ORDER BY p.penalties_awarded DESC, tm.matches DESC, p.team ASC
     LIMIT 3`,
    [refId]
  );

  // Teams conceding the most penalties against under this referee
  const { rows: topPenaltyConcededTeams } = await pool.query(
    `WITH team_matches AS (
       SELECT m.home_team AS team
       FROM matches m
       WHERE m.referee_id = $1 AND m.status = 'finished'
       UNION ALL
       SELECT m.away_team AS team
       FROM matches m
       WHERE m.referee_id = $1 AND m.status = 'finished'
     ),
     team_matches_agg AS (
       SELECT team, COUNT(*) AS matches
       FROM team_matches
       GROUP BY team
     ),
     penalty_conceded AS (
       SELECT
         CASE
           WHEN i.team_side = 'home' THEN m.away_team
           WHEN i.team_side = 'away' THEN m.home_team
           ELSE NULL
         END AS team
       FROM matches m
       JOIN incidents i ON i.match_id = m.id
       WHERE m.referee_id = $1
         AND m.status = 'finished'
         AND i.team_side IN ('home', 'away')
         AND (
           i.incident_type IN ('penalty', 'inGamePenalty')
           OR (i.incident_type = 'goal' AND i.is_penalty_goal = true)
         )
     ),
     penalty_conceded_agg AS (
       SELECT team, COUNT(*) AS penalties_conceded
       FROM penalty_conceded
       WHERE team IS NOT NULL
       GROUP BY team
     )
     SELECT
       p.team,
       p.penalties_conceded,
       tm.matches
     FROM penalty_conceded_agg p
     JOIN team_matches_agg tm ON tm.team = p.team
     ORDER BY p.penalties_conceded DESC, tm.matches DESC, p.team ASC
     LIMIT 3`,
    [refId]
  );

  return NextResponse.json({
    referee: refereeWithDerivedPenalties,
    homeAway: homeAwayWithDerivedPenalties,
    resultsDist,
    cardReasons,
    cardReasonsByTeam,
    cardsByMinute,
    homeAwayAvg: homeAwayAvg || {},
    percentiles: percentiles[0] || null,
    recentMatches,
    goalStats: goalStats || {},
    varBreakdown,
    topWinningTeams,
    topLosingTeams,
    topLessCardsTeams,
    topMoreCardsTeams,
    topPenaltyAwardedTeams,
    topPenaltyConcededTeams,
  });
}
