import { Model, DataTypes } from "sequelize";

class Servico extends Model {
  static init(sequelize) {
    return super.init(
      {
        nome: DataTypes.STRING,
        preco: DataTypes.FLOAT,
        descricao: DataTypes.STRING,
        veterinarioId: {
          type: DataTypes.INTEGER,
          field: 'veterinario_id' // Mapeia para a coluna do banco
        },
      },
      {
        sequelize,
        modelName: "Servico",
        tableName: "servicos", // Garante que usa o nome certo da tabela
        timestamps: false,     // <--- CORREÇÃO: Impede a criação de created_at/updated_at
      }
    );
  }

  static associate(models) {
    this.belongsTo(models.Veterinario, { foreignKey: "veterinarioId" });
    this.hasMany(models.Consulta, { foreignKey: "servicoId" });
  }
}

export default Servico;