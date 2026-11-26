const postgres = require("postgres");

let sqlClient;

function getDatabase() {
  if (!process.env.DATABASE_URL) {
    const error = new Error("DATABASE_URL is not configured.");
    error.statusCode = 503;
    error.publicMessage = "Database connection is not configured.";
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
  withAuthenticatedDatabase: withAuthenticatedDatabase
};
