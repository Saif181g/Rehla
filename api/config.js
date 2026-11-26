module.exports = function (request, response) {
  response.setHeader("Cache-Control", "no-store");

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed." });
  }

  var url = process.env.SUPABASE_URL;
  var anonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!url || !anonKey) {
    return response.status(503).json({
      error: "Missing SUPABASE_URL and SUPABASE_ANON_KEY (or SUPABASE_PUBLISHABLE_KEY) environment variables."
    });
  }

  return response.status(200).json({ url: url, anonKey: anonKey });
};
