const crypto = require("crypto");

const SESSION_COOKIE = "rehla_session";
const SESSION_LIFETIME_SECONDS = 12 * 60 * 60;
const APP_USER_ID = "00000000-0000-4000-8000-000000000001";

function configurationError() {
  const error = new Error("App login is not configured.");
  error.statusCode = 503;
  error.publicMessage = "App login is not configured.";
  return error;
}

function getAppConfig() {
  const username = process.env.APP_USERNAME;
  const password = process.env.APP_PASSWORD;
  const secret = process.env.APP_SESSION_SECRET;
  if (!username || !password || password.length < 12 || !secret || secret.length < 32) {
    throw configurationError();
  }
  return { username: username, password: password, secret: secret };
}

function signature(payload, secret) {
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

function safeEqual(first, second) {
  const firstHash = crypto.createHash("sha256").update(first).digest();
  const secondHash = crypto.createHash("sha256").update(second).digest();
  return crypto.timingSafeEqual(firstHash, secondHash);
}

function verifyPassword(password) {
  const config = getAppConfig();
  return safeEqual(password, config.password);
}

function setSessionCookie(request, response) {
  const config = getAppConfig();
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_LIFETIME_SECONDS;
  const payload = Buffer.from(JSON.stringify({
    sub: APP_USER_ID,
    exp: expiresAt
  })).toString("base64url");
  const token = payload + "." + signature(payload, config.secret);
  const secure = process.env.NODE_ENV === "production" || request.headers["x-forwarded-proto"] === "https";
  response.setHeader(
    "Set-Cookie",
    SESSION_COOKIE + "=" + token + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
      SESSION_LIFETIME_SECONDS + (secure ? "; Secure" : "")
  );
  return config.username;
}

function clearSessionCookie(request, response) {
  const secure = process.env.NODE_ENV === "production" || request.headers["x-forwarded-proto"] === "https";
  response.setHeader(
    "Set-Cookie",
    SESSION_COOKIE + "=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" + (secure ? "; Secure" : "")
  );
}

function getAppSession(request) {
  const config = getAppConfig();
  const cookieHeader = request.headers.cookie || "";
  const cookie = cookieHeader.split(";").map(function (part) {
    return part.trim();
  }).find(function (part) {
    return part.indexOf(SESSION_COOKIE + "=") === 0;
  });
  if (!cookie) return null;

  const token = cookie.slice(SESSION_COOKIE.length + 1);
  if (token.length > 2048) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const expectedSignature = Buffer.from(signature(parts[0], config.secret), "base64url");
  const actualSignature = Buffer.from(parts[1], "base64url");
  if (expectedSignature.length !== actualSignature.length ||
      !crypto.timingSafeEqual(expectedSignature, actualSignature)) return null;

  try {
    const payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (payload.sub !== APP_USER_ID || !Number.isInteger(payload.exp) ||
        payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return { id: APP_USER_ID, username: config.username };
  } catch (error) {
    return null;
  }
}

module.exports = {
  getAppConfig: getAppConfig,
  getAppSession: getAppSession,
  verifyPassword: verifyPassword,
  setSessionCookie: setSessionCookie,
  clearSessionCookie: clearSessionCookie
};
