const conexion = require("./conexion");
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const servidor = express();

// Carpeta exacta solicitada: public/imagenes
const dirImagenes = path.join(__dirname, "public", "imagenes");
if (!fs.existsSync(dirImagenes)) {
    fs.mkdirSync(dirImagenes, { recursive: true });
}

// Configuración de Multer (nombres cortos para respetar VARCHAR(50) de la BD)
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, dirImagenes),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        const nombreCorto = "prod_" + Date.now() + ext;
        cb(null, nombreCorto);
    }
});
const upload = multer({ storage });

// Middlewares
servidor.use(express.json());
servidor.use(express.urlencoded({ extended: true }));
servidor.use(express.static(path.join(__dirname, "public")));

// Contraseña del panel de administración (podés cambiarla aquí)
const CLAVE_ADMIN = "ambrosio2026";

// Middleware de seguridad para rutas protegidas
function verificarAdmin(req, res, next) {
    const claveRecibida = req.headers["x-admin-password"];
    if (claveRecibida === CLAVE_ADMIN) {
        next();
    } else {
        res.status(401).json({ error: "Contraseña incorrecta o no autorizada." });
    }
}

// --- RUTAS DE AUTENTICACIÓN ---
servidor.post("/api/login", (req, res) => {
    const { password } = req.body;
    if (password === CLAVE_ADMIN) {
        res.json({ ok: true });
    } else {
        res.status(401).json({ ok: false, mensaje: "Contraseña incorrecta" });
    }
});

// --- RUTAS PÚBLICAS (TIENDA) ---

// Obtener todas las categorías
servidor.get("/api/categorias", async (req, res) => {
    try {
        const [rows] = await conexion.query("SELECT * FROM categorias ORDER BY descripcion ASC");
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al obtener categorías" });
    }
});

// Obtener todos los productos con el nombre de su categoría
servidor.get("/api/productos", async (req, res) => {
    try {
        const sql = `
            SELECT p.idproducto, p.descripcion, p.precio, p.imagen, p.categoria, p.stock, c.descripcion AS nombre_categoria
            FROM productos p
            INNER JOIN categorias c ON p.categoria = c.idcategoria
            ORDER BY p.idproducto DESC
        `;
        const [rows] = await conexion.query(sql);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al obtener productos" });
    }
});

// --- RUTAS PROTEGIDAS (ADMINISTRADOR) ---

// Agregar un nuevo producto
servidor.post("/api/productos", verificarAdmin, upload.single("imagen"), async (req, res) => {
    try {
        const { descripcion, precio, categoria, stock } = req.body;
        const nombreImagen = req.file ? req.file.filename : "";

        const sql = "INSERT INTO productos (descripcion, precio, imagen, categoria, stock) VALUES (?, ?, ?, ?, ?)";
        const [result] = await conexion.query(sql, [descripcion, precio, nombreImagen, categoria, stock || 0]);

        res.json({ ok: true, id: result.insertId, mensaje: "Producto agregado correctamente" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al agregar producto (verifique que el nombre no esté duplicado)" });
    }
});

// Modificar un producto
servidor.put("/api/productos/:id", verificarAdmin, upload.single("imagen"), async (req, res) => {
    try {
        const { id } = req.params;
        const { descripcion, precio, categoria, stock } = req.body;

        if (req.file) {
            const sql = "UPDATE productos SET descripcion = ?, precio = ?, imagen = ?, categoria = ?, stock = ? WHERE idproducto = ?";
            await conexion.query(sql, [descripcion, precio, req.file.filename, categoria, stock, id]);
        } else {
            const sql = "UPDATE productos SET descripcion = ?, precio = ?, categoria = ?, stock = ? WHERE idproducto = ?";
            await conexion.query(sql, [descripcion, precio, categoria, stock, id]);
        }

        res.json({ ok: true, mensaje: "Producto actualizado correctamente" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al actualizar producto" });
    }
});

// Eliminar un producto
servidor.delete("/api/productos/:id", verificarAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        await conexion.query("DELETE FROM productos WHERE idproducto = ?", [id]);
        res.json({ ok: true, mensaje: "Producto eliminado" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al eliminar producto" });
    }
});

// Activar servidor
const puerto = process.env.PORT;
servidor.listen(puerto, function () {
    console.log("Servidor activo");
});