import { User, Veterinario } from "../models/index.js";
import redisService from "../services/redisService.js";
import eventService from "../services/eventService.js";

const TTL = Number(process.env.CACHE_TTL || 60);

class UsersController {
  // ============================================================
  // GET /users
  // Suporta:
  //  - /users?uid=xxxxx
  //  - /users?tipo=vet
  //  - /users?status_aprovacao=APROVADO
  // ============================================================
  async index(req, res) {
    try {
      const { uid, tipo, status_aprovacao } = req.query;

      // --------------------------------------
      // 1. Busca por UID (rota usada no Login)
      // --------------------------------------
      if (uid) {
        const cacheKey = `users:uid:${uid}`;

        const cached = await redisService.cacheGet(cacheKey);
        if (cached) {
          console.log(`[cache] user uid ${uid} HIT`);
          return res.json(cached);
        }

        console.log(`[cache] user uid ${uid} MISS`);

        const user = await User.findOne({
          where: { uid },
          include: [{ model: Veterinario, as: "veterinario" }],
        });

        if (!user) {
          return res.status(404).json({ error: "Usuário não encontrado." });
        }

        await redisService.cacheSet(cacheKey, user, TTL);
        return res.json(user);
      }

      // --------------------------------------
      // 2. Filtro padrão: tipo e status
      // --------------------------------------
      const where = {};
      if (tipo) where.tipo = tipo;
      if (status_aprovacao) where.status_aprovacao = status_aprovacao;

      const include = [];
      if (tipo === "vet") {
        include.push({ model: Veterinario, as: "veterinario" });
      }

      const users = await User.findAll({ where, include });
      return res.json(users);
    } catch (err) {
      console.error("UsersController.index error:", err);
      return res.status(500).json({ error: "Erro ao listar usuários." });
    }
  }

  // ============================================================
  // GET /users/:id
  // ============================================================
  async show(req, res) {
    const id = req.params.id;
    const cacheKey = `users:id:${id}`;

    try {
      const cached = await redisService.cacheGet(cacheKey);
      if (cached) {
        console.log(`[cache] user ${id} HIT`);
        return res.json(cached);
      }

      console.log(`[cache] user ${id} MISS`);

      const user = await User.findByPk(id, {
        include: [{ model: Veterinario, as: "veterinario" }],
      });

      if (!user) {
        return res.status(404).json({ error: "Usuário não encontrado." });
      }

      await redisService.cacheSet(cacheKey, user, TTL);
      return res.json(user);
    } catch (err) {
      console.error("UsersController.show error:", err);
      return res.status(500).json({ error: "Erro ao buscar usuário." });
    }
  }

  // ============================================================
  // POST /users
  // ============================================================
  async create(req, res) {
    try {
      const {
        nome,
        email,
        telefone,
        uid,
        tipo,
        status_aprovacao,
        crmv,
        especialidade,
        endereco,
        avatar,
      } = req.body;

      // Se já existir user com mesmo UID → update cache e retorna
      if (uid) {
        const existing = await User.findOne({ where: { uid } });
        if (existing) {
          await redisService.cacheSet(`users:uid:${uid}`, existing, TTL);
          return res.status(200).json(existing);
        }
      }

      const newUser = await User.create({
        nome,
        email,
        telefone,
        uid,
        tipo,
        status_aprovacao,
        crmv,
      });

      // Invalida todos os caches relacionados a users
      await redisService.cacheInvalidatePattern("users:*");

      // -------------------------------------------------------
      // Criar registro do veterinário automaticamente (se vet)
      // -------------------------------------------------------
      if (tipo === "vet") {
        try {
          await Veterinario.create({
            nome,
            email,
            telefone,
            crmv,
            especialidade,
            endereco,
            avatar,
            user_id: newUser.id,
          });

          await redisService.cacheInvalidatePattern("veterinarios:*");
        } catch (err) {
          console.warn(
            "[WARN] Falha ao criar Veterinario vinculado ao usuário:",
            err.message
          );
        }
      }

      // Evento distribuído
      await eventService.publishEvent("users-events", {
        action: "create",
        id: newUser.id,
        uid: newUser.uid,
      });

      return res.status(201).json(newUser);
    } catch (err) {
      console.error("UsersController.create error:", err);
      return res.status(500).json({ error: "Erro ao criar usuário." });
    }
  }

  // ============================================================
  // PUT /users/:id
  // ============================================================
  async update(req, res) {
    const id = req.params.id;

    try {
      const {
        nome,
        email,
        telefone,
        uid,
        tipo,
        status_aprovacao,
        crmv,
        role,
        especialidade,
        endereco,
        avatar,
      } = req.body;

      const user = await User.findByPk(id, {
        include: [{ model: Veterinario, as: "veterinario" }],
      });

      if (!user) {
        return res.status(404).json({ error: "Usuário não encontrado." });
      }

      await user.update({
        nome,
        email,
        telefone,
        uid,
        tipo,
        status_aprovacao,
        crmv,
        role,
      });

      // Atualiza os dados do veterinário se existir
      if (user.tipo === "vet" && user.veterinario) {
        await user.veterinario.update({
          especialidade,
          endereco,
          avatar,
        });

        await redisService.cacheInvalidatePattern("veterinarios:*");
      }

      // Invalida caches
      if (user.uid) {
        await redisService.cacheInvalidate(`users:uid:${user.uid}`);
      }
      await redisService.cacheInvalidate(`users:id:${id}`);
      await redisService.cacheInvalidatePattern("users:*");

      // Publish event
      await eventService.publishEvent("users-events", {
        action: "update",
        id,
        uid: user.uid,
      });

      return res.json(user);
    } catch (err) {
      console.error("UsersController.update error:", err);
      return res.status(500).json({ error: "Erro ao atualizar usuário." });
    }
  }

  // ============================================================
  // DELETE /users/:id
  // ============================================================
  async delete(req, res) {
    const id = req.params.id;

    try {
      const user = await User.findByPk(id);

      if (!user) {
        return res.status(404).json({ error: "Usuário não encontrado." });
      }

      await user.destroy();

      // Invalida caches
      if (user.uid) {
        await redisService.cacheInvalidate(`users:uid:${user.uid}`);
      }
      await redisService.cacheInvalidate(`users:id:${id}`);
      await redisService.cacheInvalidatePattern("users:*");

      // Evento
      await eventService.publishEvent("users-events", {
        action: "delete",
        id,
        uid: user.uid,
      });

      return res.json({ message: "Usuário removido com sucesso." });
    } catch (err) {
      console.error("UsersController.delete error:", err);
      return res.status(500).json({ error: "Erro ao deletar usuário." });
    }
  }
}

export default new UsersController();
