// src/controller/mapsController.js
import mapsService from "../services/mapsService.js";

class MapsController {
  async nearbyClinics(req, res) {
    try {
      const { lat, lng, radius } = req.query;

      if (!lat || !lng) {
        return res
          .status(400)
          .json({ error: "Parâmetros 'lat' e 'lng' são obrigatórios." });
      }

      const latNum = Number(lat);
      const lngNum = Number(lng);
      const radiusNum = radius ? Number(radius) : 5000;

      if (Number.isNaN(latNum) || Number.isNaN(lngNum)) {
        return res
          .status(400)
          .json({ error: "Parâmetros 'lat' e 'lng' devem ser numéricos." });
      }

      const clinics = await mapsService.findNearbyClinics(
        latNum,
        lngNum,
        radiusNum
      );

      return res.json({ clinics });
    } catch (err) {
      console.error("MapsController.nearbyClinics error:", err.message);
      return res
        .status(500)
        .json({ error: "Erro ao consultar a API do Google Maps." });
    }
  }
}

export default new MapsController();
