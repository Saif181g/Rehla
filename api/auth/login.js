const {
  getAppConfig,
  verifyPassword,
  setSessionCookie
} = require("../../lib/app-session");

function parseBody(request) {
  if (request.body && typeof request.body === "object") return request.body;
  if (typeof request.body === "string") {
    try {
      return JSON.parse(request.body);
    } catch (error) {
      return null;
    }
  }
  return null;
}

module.exports = async function (request, response) {
  response.setHeader("Cache-Control", "no-store");

  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Method not allowed." });
  }

  let config;
  try {
    config = getAppConfig();
  } catch (error) {
    return response.status(error.statusCode || 503).json({ error: "إعداد تسجيل الدخول غير مكتمل." });
  }

  const body = parseBody(request);
  if (!body || typeof body.username !== "string" || typeof body.password !== "string" ||
      !body.username.trim() || !body.password || body.username.length > 100 || body.password.length > 256) {
    return response.status(400).json({ error: "أدخل اسم مستخدم وكلمة مرور صالحين." });
  }

  if (body.username.trim().toLowerCase() !== config.username.trim().toLowerCase() ||
      !verifyPassword(body.password)) {
    return response.status(401).json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة." });
  }

  try {
    const username = setSessionCookie(request, response);
    return response.status(200).json({ username: username });
  } catch (error) {
    console.error("App login failed:", error.message);
    return response.status(500).json({ error: "تعذر تسجيل الدخول." });
  }
};
