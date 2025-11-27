import mysql from "mysql2/promise";
import dbConfig from "../src/config/database.js";

async function createDatabase() {
  const { host, username, password, database } = dbConfig;

  try {
    const connection = await mysql.createConnection({
      host: host || "127.0.0.1",
      user: username || "root",
      password: password || "",
      multipleStatements: true,
    });

    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\`;`);
    console.log(`✅ Database '${database}' criada (ou já existente).`);

    await connection.end();
  } catch (err) {
    console.error("❌ Erro ao criar database:", err.message);
    process.exit(1);
  }
}

createDatabase();
