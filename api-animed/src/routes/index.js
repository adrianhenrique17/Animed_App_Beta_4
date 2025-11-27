import express from "express";

import UsersController from "../controller/userController.js";
import VeterinariosController from "../controller/veterinarioController.js";
import { upload } from "../middleware/upload.js";
import { verifyFirebaseToken, isAdmin } from "../middleware/authFirebase.js";
import ServicosController from "../controller/servicoController.js";
import ConsultasController from "../controller/consultaController.js";
import uploadPet from "../middleware/uploadPet.js";
import MapsController from "../controller/mapsController.js";

const router = express.Router();

// -------- MAPS / GOOGLE --------
router.get("/maps/clinicas-proximas", MapsController.nearbyClinics);

/* -------- USERS -------- */
router.get("/test", (req, res) => res.send("OK")); // <--- teste
router.get("/users", UsersController.index);
router.get("/users/:id", UsersController.show);
router.post("/users", UsersController.create);
router.put("/users/:id", UsersController.update);
router.delete("/users/:id", UsersController.delete);

/* -------- VETERINÁRIOS -------- */
router.get("/veterinarios", VeterinariosController.index);
router.get("/veterinarios/:id", VeterinariosController.show);
router.post("/veterinarios", VeterinariosController.create);
router.post(
  "/veterinarios/:id/avatar",
  verifyFirebaseToken,
  upload.single("avatar"),
  VeterinariosController.uploadAvatar
);
router.put("/veterinarios/:id", VeterinariosController.update);
router.delete("/veterinarios/:id", VeterinariosController.delete);

/* -------- SERVIÇOS -------- */
router.get("/servicos", ServicosController.index);
router.get("/servicos/:id", ServicosController.show);
router.post("/servicos", ServicosController.create);
router.put("/servicos/:id", ServicosController.update);
router.delete("/servicos/:id", ServicosController.delete);

/* -------- CONSULTAS -------- */
router.get("/consultas", ConsultasController.index);
router.get("/consultas/:id", ConsultasController.show);
router.post("/consultas", ConsultasController.create);
router.put("/consultas/:id", ConsultasController.update);
router.delete("/consultas/:id", ConsultasController.delete);

/* -------- UPLOAD PET -------- */
router.post("/uploads/pet", uploadPet.single("petImage"), (req, res) => {
  if (!req.file)
    return res.status(400).json({ error: "Nenhum arquivo enviado." });
  return res.json({ filename: req.file.filename });
});

export default router;
