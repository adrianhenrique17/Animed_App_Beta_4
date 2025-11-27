import fs from "fs";
import path from "path";
import { Sequelize, DataTypes } from "sequelize";
import { fileURLToPath, pathToFileURL } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const env = process.env.NODE_ENV || "development";
const configPath = path.join(__dirname, "..", "..", "config", "config.json");
const configFile = JSON.parse(fs.readFileSync(configPath, "utf8"));
const config = configFile[env];

const db = {};

const sequelize = new Sequelize(
  config.database,
  config.username,
  config.password,
  config
);

for (const file of fs.readdirSync(__dirname)) {
  if (file !== path.basename(__filename) && file.endsWith(".js")) {
    const modelPath = path.join(__dirname, file);
    const modelUrl = pathToFileURL(modelPath).href;
    const modelModule = await import(modelUrl);
    const modelDef = modelModule.default;
    let model;

    // Support two styles:
    // - factory function: export default (sequelize, DataTypes) => sequelize.define(...)
    // - class with static init: export default class X extends Model { static init(sequelize) { ... } }
    if (typeof modelDef === "function" && typeof modelDef.init === "function") {
      // class style
      model = modelDef.init(sequelize, DataTypes) || modelDef;
    } else if (typeof modelDef === "function") {
      // factory style
      model = modelDef(sequelize, DataTypes);
    } else {
      continue;
    }

    db[model.name] = model;
  }
}

for (const modelName of Object.keys(db)) {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
}

db.sequelize = sequelize;
db.Sequelize = Sequelize;

export default db;

// Export named models for controllers that import them by name
export const { Consulta, User, Veterinario, Servico } = db;
