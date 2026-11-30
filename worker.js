const OWNER = "jdyxtramvaya-byte";
const REPO = "anna-date";
const FILE_PATH = "answer.txt";
const MAX_BODY_BYTES = 4000;

function corsHeaders(origin, allowedOrigin) {
  const headers = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
  if (origin && origin === allowedOrigin) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}

function utf8ToBase64(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function githubRequest(env, method, url, body) {
  return fetch(url, {
    method,
    headers: {
      "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || "https://jdyxtramvaya-byte.github.io";
    const headers = corsHeaders(origin, allowedOrigin);

    if (request.method === "OPTIONS") {
      if (origin !== allowedOrigin) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers });
    }
    if (origin !== allowedOrigin) return json({ error: "Origin not allowed" }, 403, headers);
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, headers);
    if (!env.GITHUB_TOKEN) return json({ error: "Worker is not configured" }, 500, headers);

    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
      return json({ error: "Request too large" }, 413, headers);
    }

    let data;
    try { data = JSON.parse(raw); } catch { return json({ error: "Invalid JSON" }, 400, headers); }

    const fields = ["date", "time", "place", "mood"];
    if (!data || fields.some((key) => typeof data[key] !== "string" || !data[key].trim() || data[key].length > 120)) {
      return json({ error: "Invalid response data" }, 400, headers);
    }

    const timestamp = new Date().toLocaleString("ru-RU", {
      timeZone: "Europe/Moscow",
      dateStyle: "short",
      timeStyle: "medium"
    });
    const entry = [
      "ОТВЕТ НА ПРИГЛАШЕНИЕ",
      `Дата ответа: ${timestamp} (МСК)`,
      `Дата встречи: ${data.date}`,
      `Время: ${data.time}`,
      `Место: ${data.place}`,
      `Настроение: ${data.mood}`,
      "----------------------------------------",
      ""
    ].join("\n");

    const apiUrl = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${FILE_PATH}`;
    let sha;
    let previous = "";
    const current = await githubRequest(env, "GET", apiUrl);
    if (current.status === 200) {
      const file = await current.json();
      sha = file.sha;
      try { previous = new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\n/g, "")), c => c.charCodeAt(0))); }
      catch { return json({ error: "Could not read existing answer file" }, 502, headers); }
    } else if (current.status !== 404) {
      return json({ error: "Could not read GitHub file" }, 502, headers);
    }

    const content = previous + (previous && !previous.endsWith("\n") ? "\n" : "") + entry;
    if (content.length > 50000) return json({ error: "Answer log is full" }, 507, headers);

    const saved = await githubRequest(env, "PUT", apiUrl, {
      message: "Save invitation response",
      content: utf8ToBase64(content),
      ...(sha ? { sha } : {})
    });
    if (!saved.ok) {
      return json({ error: "GitHub could not save the response" }, 502, headers);
    }

    return json({ ok: true }, 200, headers);
  }
};