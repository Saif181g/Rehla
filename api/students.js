const {
  authenticateRequest,
  withAuthenticatedDatabase
} = require("../lib/supabase-server");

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

function validateStudent(body) {
  if (!body || typeof body !== "object") return "Invalid request body.";
  if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 100) {
    return "Enter a student name up to 100 characters.";
  }
  if (typeof body.student_phone !== "string" || body.student_phone.length > 30) {
    return "Student phone must be 30 characters or fewer.";
  }
  if (typeof body.guardian_phone !== "string" || body.guardian_phone.length > 30) {
    return "Guardian phone must be 30 characters or fewer.";
  }
  return null;
}

function validId(id) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

module.exports = async function (request, response) {
  response.setHeader("Cache-Control", "no-store");

  if (["GET", "POST", "PUT", "DELETE"].indexOf(request.method) === -1) {
    response.setHeader("Allow", "GET, POST, PUT, DELETE");
    return response.status(405).json({ error: "Method not allowed." });
  }

  try {
    const authentication = await authenticateRequest(request);
    if (!authentication.user) {
      return response.status(authentication.statusCode).json({ error: authentication.error });
    }

    const user = authentication.user;
    const requestUrl = new URL(request.url, "http://localhost");
    const id = requestUrl.searchParams.get("id");

    if (request.method === "GET") {
      const students = await withAuthenticatedDatabase(user, function (transaction) {
        return transaction`
          select id, name, student_phone, guardian_phone
          from public.students
          where owner_id = ${user.id}
          order by created_at desc
        `;
      });
      return response.status(200).json(students);
    }

    if (request.method === "DELETE") {
      if (!id || !validId(id)) return response.status(400).json({ error: "A valid student ID is required." });
      const deleted = await withAuthenticatedDatabase(user, function (transaction) {
        return transaction`
          delete from public.students
          where id = ${id} and owner_id = ${user.id}
          returning id
        `;
      });
      if (!deleted.length) return response.status(404).json({ error: "Student not found." });
      return response.status(200).json({ success: true });
    }

    const body = parseBody(request);
    const validationError = validateStudent(body);
    if (validationError) return response.status(400).json({ error: validationError });

    const student = {
      name: body.name.trim(),
      student_phone: body.student_phone.trim(),
      guardian_phone: body.guardian_phone.trim()
    };

    if (request.method === "POST") {
      const inserted = await withAuthenticatedDatabase(user, function (transaction) {
        return transaction`
          insert into public.students (name, student_phone, guardian_phone)
          values (${student.name}, ${student.student_phone}, ${student.guardian_phone})
          returning id, name, student_phone, guardian_phone
        `;
      });
      return response.status(201).json(inserted[0]);
    }

    if (!id || !validId(id)) return response.status(400).json({ error: "A valid student ID is required." });
    const updated = await withAuthenticatedDatabase(user, function (transaction) {
      return transaction`
        update public.students
        set name = ${student.name},
            student_phone = ${student.student_phone},
            guardian_phone = ${student.guardian_phone}
        where id = ${id} and owner_id = ${user.id}
        returning id, name, student_phone, guardian_phone
      `;
    });
    if (!updated.length) return response.status(404).json({ error: "Student not found." });
    return response.status(200).json(updated[0]);
  } catch (error) {
    console.error("Student API request failed:", error.message);
    const statusCode = error.statusCode || 500;
    const message = statusCode === 503
      ? "Database connection is not configured."
      : "Could not complete the student request.";
    return response.status(statusCode).json({ error: message });
  }
};
