import { withClient } from "../../../lib/database";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // A single connection keeps `opened_connections` deterministic: it counts
    // the other open connections plus this one.
    const database = await withClient(async (client) => {
      const version = await client.query("SHOW server_version;");
      const maxConnections = await client.query("SHOW max_connections;");
      const openedConnections = await client.query(
        "SELECT count(*)::int AS opened_connections FROM pg_stat_activity WHERE datname = current_database();",
      );

      return {
        version: version.rows[0].server_version,
        max_connections: Number(maxConnections.rows[0].max_connections),
        opened_connections: openedConnections.rows[0].opened_connections,
      };
    });

    return Response.json({
      updated_at: new Date().toISOString(),
      dependencies: { database },
    });
  } catch (error) {
    // The full error (with details) stays in the server logs only.
    console.error("GET /api/v1/status failed:", error);

    return Response.json(
      { error: "503: Could not read the database status." },
      { status: 503 },
    );
  }
}
