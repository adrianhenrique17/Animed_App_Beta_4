import { Model, DataTypes } from "sequelize";

class User extends Model {
  static init(sequelize) {
    return super.init(
      {
        nome: DataTypes.STRING,
        email: DataTypes.STRING,
        telefone: DataTypes.STRING,
        tipo: { type: DataTypes.STRING, allowNull: true }, // 'tutor' | 'vet'
        status_aprovacao: { type: DataTypes.STRING, allowNull: true }, // 'PENDENTE' | 'APROVADO'
        crmv: { type: DataTypes.STRING, allowNull: true },
        uid: { type: DataTypes.STRING, allowNull: true },
        role: { type: DataTypes.STRING, allowNull: false, defaultValue: 'user' },
      },
      {
        sequelize,
        modelName: "User",
        tableName: "users",
        underscored: true,
        timestamps: true,
      }
    );
  }

  static associate(models) {
    this.hasMany(models.Consulta, { foreignKey: "userId" });
    this.hasOne(models.Veterinario, { foreignKey: 'user_id', sourceKey: 'id', as: 'veterinario' });
  }
}

export default User;
