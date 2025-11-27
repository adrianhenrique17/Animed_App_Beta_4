export default (sequelize, DataTypes) => {
  const Veterinario = sequelize.define(
    "Veterinario",
    {
      nome: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      email: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      telefone: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      especialidade: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      crmv: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      available_days: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      available_times: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      endereco: {
        type: DataTypes.STRING,
        allowNull: true,
      }
      ,
      avatar: {
        type: DataTypes.STRING,
        allowNull: true,
      }
    },
    {
      tableName: "veterinarios",
      timestamps: false,
    }
  );

  // <--- CORREÇÃO: Associação adicionada
  Veterinario.associate = (models) => {
    Veterinario.hasMany(models.Servico, {
      foreignKey: "veterinarioId",
      as: "services" // O app espera receber "services"
    });
    Veterinario.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  return Veterinario;
};