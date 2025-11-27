import axios from "axios";

const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY;

if (!GOOGLE_MAPS_API_KEY) {
  console.warn(
    "[mapsService] GOOGLE_MAPS_API_KEY não configurada. As chamadas ao Google Maps podem falhar."
  );
}

async function findNearbyClinics(lat, lng, radius = 5000) {
  if (!GOOGLE_MAPS_API_KEY) {
    throw new Error("GOOGLE_MAPS_API_KEY não definida.");
  }

  const url = "https://maps.googleapis.com/maps/api/place/nearbysearch/json";

  const params = {
    location: `${lat},${lng}`,
    radius,
    type: "veterinary_care",
    key: GOOGLE_MAPS_API_KEY,
  };

  const response = await axios.get(url, { params, timeout: 3000 });

  return (response.data.results || []).map((place) => ({
    name: place.name,
    address: place.vicinity,
    location: place.geometry?.location,
    rating: place.rating,
    placeId: place.place_id,
  }));
}

export default {
  findNearbyClinics,
};
