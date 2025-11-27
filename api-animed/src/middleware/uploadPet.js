import multer from 'multer';
import path from 'path';

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(process.cwd(), 'uploads'));
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const name = `pet_${Date.now()}${ext}`;
    cb(null, name);
  },
});

const uploadPet = multer({ storage });

export default uploadPet;
