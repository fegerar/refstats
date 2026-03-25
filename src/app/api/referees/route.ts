import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export async function GET(req: NextRequest) {
  const search = req.nextUrl.searchParams.get("q") || "";
  const sort = req.nextUrl.searchParams.get("sort") || "name";
  const order = req.nextUrl.searchParams.get("order") === "desc" ? "DESC" : "ASC";

  const validSorts: Record<string, string> = {
    name: "r.name",
    matches: "COALESCE(cs.total_matches, 0)",
    yellows_per_match: "COALESCE(cs.yellows_per_match, 0)",
    reds_per_match: "COALESCE(cs.reds_per_match, 0)",
    cards_per_match: "COALESCE(cs.yellows_per_match, 0) + COALESCE(cs.reds_per_match, 0)",
  };

  const sortCol = validSorts[sort] || "r.name";

  const { rows } = await pool.query(
    `WITH penalties AS (
       SELECT
         m.referee_id AS id,
         COUNT(*) FILTER (
           WHERE i.incident_type IN ('penalty', 'inGamePenalty')
              OR (i.incident_type = 'goal' AND i.is_penalty_goal = true)
         ) AS penalties
       FROM matches m
       LEFT JOIN incidents i ON i.match_id = m.id
       WHERE m.status = 'finished' AND m.referee_id IS NOT NULL
       GROUP BY m.referee_id
     )
     SELECT
       r.id,
       r.sofascore_id,
       r.name,
       r.country,
       COALESCE(cs.total_matches, 0) AS matches,
       COALESCE(cs.total_yellows, 0) AS yellow_cards,
       COALESCE(cs.total_reds, 0) AS red_cards,
       COALESCE(cs.yellows_per_match, 0) AS yellows_per_match,
       COALESCE(cs.reds_per_match, 0) AS reds_per_match,
       COALESCE(p.penalties, 0) AS penalties,
       COALESCE(cs.total_var_reviews, 0) AS var_reviews
     FROM referees r
     LEFT JOIN referee_career_stats cs ON cs.id = r.id
     LEFT JOIN penalties p ON p.id = r.id
     WHERE r.name ILIKE $1
     ORDER BY ${sortCol} ${order}`,
    [`%${search}%`]
  );

  return NextResponse.json(rows);
}
