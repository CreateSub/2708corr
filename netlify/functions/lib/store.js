/**
 * Netlify Blobs with env / local filesystem fallback.
 *
 * Priority:
 * 1) connectLambda(event) + getStore(name) — Functions v1
 * 2) siteID + token from env (NETLIFY_SITE_ID + NETLIFY_AUTH_TOKEN)
 * 3) local JSON files under .netlify/blobs-fallback/ (только локально / netlify dev)
 *
 * На проде Netlify НЕ используем /tmp — данные там не общие между браузерами.
 */
const { getStore, connectLambda } = require("@netlify/blobs");
const fs = require("fs");
const path = require("path");

function fileStoreRoot(name) {
  const base = path.join(process.cwd(), ".netlify", "blobs-fallback", name);
  fs.mkdirSync(base, { recursive: true });
  return base;
}

function createFileStore(name) {
  const root = fileStoreRoot(name);
  return {
    async get(key, opts) {
      const file = path.join(root, encodeURIComponent(key) + ".json");
      if (!fs.existsSync(file)) return null;
      const raw = fs.readFileSync(file, "utf8");
      if (opts && opts.type === "json") {
        try {
          return JSON.parse(raw);
        } catch {
          return null;
        }
      }
      return raw;
    },
    async setJSON(key, value) {
      const file = path.join(root, encodeURIComponent(key) + ".json");
      fs.writeFileSync(file, JSON.stringify(value), "utf8");
    },
    async set(key, value) {
      const file = path.join(root, encodeURIComponent(key) + ".json");
      fs.writeFileSync(file, typeof value === "string" ? value : String(value), "utf8");
    },
  };
}

function isNetlifyRuntime() {
  return Boolean(
    process.env.NETLIFY ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.NETLIFY_DEV === "true"
  );
}

function envCredentials() {
  const siteID = process.env.NETLIFY_SITE_ID || process.env.SITE_ID;
  const token =
    process.env.NETLIFY_AUTH_TOKEN ||
    process.env.NETLIFY_BLOBS_TOKEN ||
    process.env.BLOBS_TOKEN;
  return siteID && token ? { siteID, token } : null;
}

/**
 * @param {string} name
 * @param {object} [event] — Lambda event for connectLambda (Functions v1)
 */
function getRentalStore(name, event) {
  if (event) {
    try {
      connectLambda(event);
    } catch (_) {
      /* already connected or not a Lambda event */
    }
  }

  const creds = envCredentials();
  if (creds) {
    return getStore({ name, siteID: creds.siteID, token: creds.token });
  }

  try {
    return getStore(name);
  } catch (err) {
    const msg = String(err && err.message ? err.message : err);

    // На Netlify временный /tmp нельзя — заказы «пропадают» в другом браузере
    if (isNetlifyRuntime() && process.env.NETLIFY_DEV !== "true") {
      throw new Error(
        "Netlify Blobs не настроены. В Environment variables добавьте NETLIFY_SITE_ID и NETLIFY_AUTH_TOKEN (Personal Access Token с доступом к Blobs), затем Redeploy. " +
          msg
      );
    }

    if (/not been configured|siteID|token|MissingBlobs/i.test(msg)) {
      console.warn(
        "[blobs] Using local file store (.netlify/blobs-fallback). For shared DB set NETLIFY_SITE_ID + NETLIFY_AUTH_TOKEN"
      );
      return createFileStore(name);
    }
    throw err;
  }
}

module.exports = { getRentalStore, createFileStore };
