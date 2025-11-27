// Arquivo: src/database/sync.js

import connection from "./index.js"; 

async function generateTables() {
  try {
    await connection.authenticate();
    console.log("✅ Conexão estabelecida com sucesso.");

    // O comando que cria as tabelas:
    // O parâmetro { alter: true } sincroniza as alterações sem apagar os dados existentes.
    await connection.sync({ alter: true }); 
    
    console.log("✅ Tabelas criadas/sincronizadas com sucesso!");

  } catch (error) {
    console.error("❌ Erro ao sincronizar o banco de dados:", error);
  } finally {
    await connection.close();
  }
}

generateTables();