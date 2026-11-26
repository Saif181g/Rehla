const { getAppSession } = require("../../lib/app-session");

module.exports = function (request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed." });
  }

  try {
    const session = getAppSession(request);
    if (!session) return response.status(401).json({ error: "Not signed in." });
    return response.status(200).json({ username: session.username });
  } catch (error) {
    return response.status(error.statusCode || 500).json({ error: "إعداد تسجيل الدخول غير مكتمل." });
  }
};
