import { Request } from 'express';
import multer, { FileFilterCallback, StorageEngine } from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// __dirname no existe en ES Modules, así que lo construimos
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carpeta heredada donde antes se guardaban las imágenes en disco. Se conserva
// solo para seguir sirviendo archivos antiguos en desarrollo local; las fotos
// nuevas se guardan en TiDB (modelo ImagenProducto) y sobreviven a los
// redeploys de Render, donde el disco es efímero.
export const RUTA_IMAGENES = path.resolve(
    process.env.RUTA_IMAGENES || path.join(__dirname, '../../public/img')
);

const TIPOS_PERMITIDOS = ['image/jpeg', 'image/png', 'image/jpg'];

// 1) Filtro: rechaza todo lo que no sea JPG/PNG
const fileFilter = (
    req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback
): void => {
    if (TIPOS_PERMITIDOS.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Solo se permiten archivos JPEG, PNG y JPG'));
    }
};

// 2) Almacenamiento en memoria: el controlador recibe el Buffer y lo inserta
// en la tabla imagenes_producto de la base de datos.
const storage: StorageEngine = multer.memoryStorage();

// 3) Instancia final. El campo del formulario DEBE llamarse "imagen"
export const uploadImagen = multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 } // 5 MB
}).single('imagen');
