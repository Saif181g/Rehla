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

  const username = process.env.ADMIN_USERNAME;
  const email = process.env.ADMIN_EMAIL;
  const supabaseUrl = process.env.SUPABASE_URL;
  const publicKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!username || !email || !supabaseUrl || !publicKey) {
    return response.status(503).json({ error: "إعداد تسجيل الدخول غير مكتمل." });
  }

  const body = parseBody(request);
  if (!body || typeof body.username !== "string" || typeof body.password !== "string") {
    return response.status(400).json({ error: "أدخل اسم المستخدم وكلمة المرور." });
  }
  if (!body.username.trim() || !body.password || body.username.length > 100 || body.password.length > 256) {
    return response.status(400).json({ error: "أدخل اسم مستخدم وكلمة مرور صالحين." });
  }

  if (body.username.trim().toLowerCase() !== username.trim().toLowerCase()) {
    return response.status(401).json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة." });
  }

  try {
    const authResponse = await fetch(supabaseUrl.replace(/\/+$/, "") + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: {
        apikey: publicKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email: email, password: body.password })
    });

    if (authResponse.status === 400 || authResponse.status === 401) {
      return response.status(401).json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة." });
    }
    if (!authResponse.ok) {
      return response.status(502).json({ error: "خدمة تسجيل الدخول غير متاحة مؤقتًا." });
    }

    const session = await authResponse.json();
    if (!session.access_token || !session.refresh_token) {
      return response.status(502).json({ error: "تعذر إنشاء جلسة تسجيل الدخول." });
    }

    return response.status(200).json({
      access_token: session.access_token,
      refresh_token: session.refresh_token
    });
  } catch (error) {
    console.error("Single-account login request failed:", error.message);
    return response.status(502).json({ error: "تعذر الاتصال بخدمة تسجيل الدخول." });
  }
};
