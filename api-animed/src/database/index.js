import { Sequelize } from "sequelize";
import dbConfig from "../config/database.js";

import User from "../models/user.js";
import Veterinario from "../models/veterinario.js";
import Servico from "../models/servico.js";
import Consulta from "../models/consulta.js";

const connection = new Sequelize(dbConfig);

// Inicializar as models (suporta classes com static init e fábricas que retornam model)
const modelDefs = [User, Veterinario, Servico, Consulta];

for (const def of modelDefs) {
	try {
		// class with static init
		if (def && typeof def.init === "function") {
			def.init(connection);
		} else if (typeof def === "function") {
			// factory style: call with (sequelize, DataTypes)
			// some factory functions expect DataTypes as 2nd arg
			def(connection, Sequelize.DataTypes ?? undefined);
		}
	} catch (err) {
		// ignore per-model init errors here — they'll surface during sync/authenticate
		console.error("Erro ao inicializar model:", err);
	}
}

// Inicializar associações (se existirem)
Object.values(connection.models).forEach((model) => {
	if (model && typeof model.associate === "function") {
		model.associate(connection.models);
	}
});

export default connection;
