const { clearSessionCookie } = require("../../lib/app-session");

module.exports = function (request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Method not allowed." });
  }

  clearSessionCookie(request, response);
  return response.status(200).json({ success: true });
};
