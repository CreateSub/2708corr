const { getDatabase } = require("@netlify/database");

let database;

function loadDatabase() {
  if (!database) database = getDatabase();
  return database;
}

function getRentalStore(namespace) {
  return {
    async get(key, options) {
      const db = loadDatabase();
      const [record] = await db.sql`
        SELECT "value"
        FROM "rental_storage"
        WHERE "namespace" = ${namespace} AND "key" = ${key}
        LIMIT 1
      `;

      if (!record) return null;
      if (options && options.type === "json") return record.value;
      return typeof record.value === "string"
        ? record.value
        : JSON.stringify(record.value);
    },

    async setJSON(key, value) {
      const db = loadDatabase();
      const serializedValue = JSON.stringify(value);

      await db.sql`
        INSERT INTO "rental_storage" ("namespace", "key", "value", "updated_at")
        VALUES (${namespace}, ${key}, ${serializedValue}::jsonb, NOW())
        ON CONFLICT ("namespace", "key") DO UPDATE
        SET "value" = EXCLUDED."value", "updated_at" = EXCLUDED."updated_at"
      `;
    },

    async set(key, value) {
      return this.setJSON(key, value);
    },
  };
}

module.exports = { getRentalStore };
