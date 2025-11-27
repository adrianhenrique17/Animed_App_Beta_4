import { Model, DataTypes } from "sequelize";

class Consulta extends Model {
  static init(sequelize) {
    return super.init(
      {
        dataHora: DataTypes.DATE,
        status: DataTypes.STRING,
        observacoes: DataTypes.STRING,

        userId: DataTypes.INTEGER,
        veterinarioId: DataTypes.INTEGER,
        servicoId: DataTypes.INTEGER,
        userUid: DataTypes.STRING,

        // Novos campos para agendamento completo
        nomeTutor: DataTypes.STRING,
        telefoneTutor: DataTypes.STRING,
        nomePet: DataTypes.STRING,
        petImage: DataTypes.STRING,
      },
      {
        sequelize,
        modelName: "Consulta",
        tableName: "consulta",
        underscored: true, // mapeia dataHora -> data_hora, userId -> user_id, etc.
        timestamps: true,
      }
    );
  }

  static associate(models) {
    this.belongsTo(models.User, { foreignKey: "userId" });
    this.belongsTo(models.Veterinario, { foreignKey: "veterinarioId" });
    this.belongsTo(models.Servico, { foreignKey: "servicoId" });

    // Remover — NÃO existe Pet
    // this.belongsTo(models.Pet, { foreignKey: "petId" });
  }
}

export default Consulta;
