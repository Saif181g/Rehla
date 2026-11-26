const postgres = require("postgres");

let sqlClient;

function getDatabase() {
  if (!process.env.DATABASE_URL) {
    const error = new Error("DATABASE_URL is not configured.");
    error.statusCode = 503;
    throw error;
  }

  if (!sqlClient) {
    const connectionUrl = new URL(process.env.DATABASE_URL);
    connectionUrl.searchParams.delete("pgbouncer");
    sqlClient = postgres(connectionUrl.toString(), {
      prepare: false,
      max: 1,
      connect_timeout: 10,
      idle_timeout: 20
    });
  }

  return sqlClient;
}

async function authenticateRequest(request) {
  const authorization = request.headers.authorization || "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  if (!match) return { error: "Authentication required.", statusCode: 401 };

  const supabaseUrl = process.env.SUPABASE_URL;
  const publicKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !publicKey) {
    return { error: "Supabase Auth is not configured.", statusCode: 503 };
  }

  const response = await fetch(supabaseUrl.replace(/\/+$/, "") + "/auth/v1/user", {
    headers: {
      apikey: publicKey,
      authorization: "Bearer " + match[1]
    }
  });

  if (response.status === 401 || response.status === 403) {
    return { error: "Your session has expired. Please sign in again.", statusCode: 401 };
  }
  if (!response.ok) {
    return { error: "Could not verify the Supabase session.", statusCode: 502 };
  }

  const user = await response.json();
  if (!user || typeof user.id !== "string") {
    return { error: "Could not verify the Supabase session.", statusCode: 401 };
  }
  if (!process.env.ADMIN_EMAIL) {
    return { error: "Single-account access is not configured.", statusCode: 503 };
  }
  if (typeof user.email !== "string" || user.email.trim().toLowerCase() !== process.env.ADMIN_EMAIL.trim().toLowerCase()) {
    return { error: "This account is not authorized.", statusCode: 403 };
  }

  return { user: user };
}

async function withAuthenticatedDatabase(user, callback) {
  const sql = getDatabase();
  return sql.begin(async function (transaction) {
    await transaction`set local role authenticated`;
    await transaction`select set_config('request.jwt.claims', ${JSON.stringify({
      sub: user.id,
      role: "authenticated"
    })}, true)`;
    return callback(transaction);
  });
}

module.exports = {
  authenticateRequest: authenticateRequest,
  withAuthenticatedDatabase: withAuthenticatedDatabase
};
