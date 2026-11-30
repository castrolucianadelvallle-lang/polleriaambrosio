// Número de WhatsApp del negocio (Reemplazar por el número real con código de país sin +)
const TELEFONO_WHATSAPP = "5492342411556";

let todosLosProductos = [];
let todasLasCategorias = [];
let carrito = JSON.parse(localStorage.getItem("carritoAmbrosio")) || [];
let categoriaSeleccionada = "todas";
let textoBusqueda = "";

document.addEventListener("DOMContentLoaded", () => {
    // Detectar si estamos en la tienda o en el administrador
    if (document.getElementById("loginScreen")) {
        inicializarAdmin();
    } else {
        inicializarTienda();
    }
});

/* ==========================================================================
   LÓGICA DE LA TIENDA (index.html y sobre-nosotros.html)
   ========================================================================== */
async function inicializarTienda() {
    configurarHeaderYCarrito();
    iniciarCarrusel();
    actualizarVistaCarrito();

    await Promise.all([cargarCategorias(), cargarProductos()]);
}

function configurarHeaderYCarrito() {
    // Menú hamburguesa móvil
    const btnHamburguesa = document.getElementById("btnHamburguesa");
    const navMenu = document.getElementById("navMenu");
    if (btnHamburguesa && navMenu) {
        btnHamburguesa.addEventListener("click", () => {
            navMenu.classList.toggle("open");
        });
    }

    // Desplegable de categorías en el navbar
    const btnDropdown = document.getElementById("btnDropdownCat");
    const navDropdown = btnDropdown ? btnDropdown.parentElement : null;

    if (btnDropdown && navDropdown) {
        btnDropdown.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            navDropdown.classList.toggle("open");
        });

        // Cerrar el desplegable si se hace clic fuera de él
        document.addEventListener("click", (e) => {
            if (!navDropdown.contains(e.target)) {
                navDropdown.classList.remove("open");
            }
        });
    }
    

    // Lupa / Buscador
    const btnAbrirBuscador = document.getElementById("btnAbrirBuscador");
    const btnCerrarBuscador = document.getElementById("btnCerrarBuscador");
    const barraBusqueda = document.getElementById("barraBusqueda");
    const inputBuscador = document.getElementById("inputBuscador");

    if (btnAbrirBuscador && barraBusqueda) {
        btnAbrirBuscador.addEventListener("click", () => {
            barraBusqueda.classList.toggle("active");
            if (barraBusqueda.classList.contains("active")) {
                inputBuscador.focus();
            }
        });
    }

    if (btnCerrarBuscador) {
        btnCerrarBuscador.addEventListener("click", () => {
            barraBusqueda.classList.remove("active");
            inputBuscador.value = "";
            textoBusqueda = "";
            renderizarProductos();
        });
    }

    if (inputBuscador) {
        inputBuscador.addEventListener("input", (e) => {
            textoBusqueda = e.target.value.toLowerCase().trim();
            renderizarProductos();
            const seccionProd = document.getElementById("productos");
            if (seccionProd && textoBusqueda.length === 1) {
                seccionProd.scrollIntoView({ behavior: "smooth" });
            }
        });
    }

    // Carrito Drawer
    const btnAbrirCarrito = document.getElementById("btnAbrirCarrito");
    const btnCerrarCarrito = document.getElementById("btnCerrarCarrito");
    const cartOverlay = document.getElementById("cartOverlay");
    const cartDrawer = document.getElementById("cartDrawer");

    const abrirCarrito = () => {
        cartDrawer.classList.add("active");
        cartOverlay.classList.add("active");
    };
    const cerrarCarrito = () => {
        cartDrawer.classList.remove("active");
        cartOverlay.classList.remove("active");
    };

    if (btnAbrirCarrito) btnAbrirCarrito.addEventListener("click", abrirCarrito);
    if (btnCerrarCarrito) btnCerrarCarrito.addEventListener("click", cerrarCarrito);
    if (cartOverlay) cartOverlay.addEventListener("click", cerrarCarrito);

    // Botón Continuar Compra -> WhatsApp
    const btnContinuar = document.getElementById("btnContinuarCompra");
    if (btnContinuar) {
        btnContinuar.addEventListener("click", enviarPedidoWhatsApp);
    }
}

async function cargarCategorias() {
    try {
        const res = await fetch("/api/categorias");
        todasLasCategorias = await res.json();

        const menuNav = document.getElementById("menuCategorias");
        const pillsContainer = document.getElementById("filtrosCategorias");

        todasLasCategorias.forEach((cat) => {
            // Agregar al desplegable del header
            if (menuNav) {
                const li = document.createElement("li");
                li.innerHTML = `<a href="#productos" data-cat="${cat.idcategoria}">${cat.descripcion}</a>`;
                menuNav.appendChild(li);
            }
            // Agregar a los botones filtro sobre la grilla
            if (pillsContainer) {
                const btn = document.createElement("button");
                btn.className = "pill-btn";
                btn.dataset.cat = cat.idcategoria;
                btn.textContent = cat.descripcion;
                pillsContainer.appendChild(btn);
            }
        });

        // Eventos de selección en ambos lugares
        document.querySelectorAll("[data-cat]").forEach((el) => {
            el.addEventListener("click", (e) => {
                categoriaSeleccionada = e.currentTarget.dataset.cat;
                actualizarBotonesActivos();
                renderizarProductos();
                const navMenu = document.getElementById("navMenu");
                if (navMenu) navMenu.classList.remove("open");
            });
        });
    } catch (error) {
        console.error("Error cargando categorías:", error);
    }
}

function actualizarBotonesActivos() {
    document.querySelectorAll(".pill-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.cat === String(categoriaSeleccionada));
    });
}

async function cargarProductos() {
    try {
        const res = await fetch("/api/productos");
        todosLosProductos = await res.json();
        renderizarProductos();
    } catch (error) {
        console.error("Error cargando productos:", error);
    }
}

function renderizarProductos() {
    const grilla = document.getElementById("grillaProductos");
    if (!grilla) return;

    const filtrados = todosLosProductos.filter((prod) => {
        const coincideCat =
            categoriaSeleccionada === "todas" ||
            String(prod.categoria) === String(categoriaSeleccionada);
        const coincideTexto =
            prod.descripcion.toLowerCase().includes(textoBusqueda) ||
            prod.nombre_categoria.toLowerCase().includes(textoBusqueda);
        return coincideCat && coincideTexto;
    });

    if (filtrados.length === 0) {
        grilla.innerHTML = `<p style="grid-column: 1/-1; text-align:center; padding: 30px;">No se encontraron productos con ese criterio.</p>`;
        return;
    }

    grilla.innerHTML = filtrados
        .map((prod) => {
            const rutaImg = prod.imagen ? `imagenes/${prod.imagen}` : "imagenes/logo.png";
            const precioFormateado = Number(prod.precio).toLocaleString("es-AR", {
                minimumFractionDigits: 2
            });

            return `
            <article class="producto-card">
                <div class="producto-img-box">
                    <span class="producto-cat-badge">${prod.nombre_categoria}</span>
                    <img src="${rutaImg}" onerror="this.onerror=null;this.src='imagenes/logo.png'" alt="${prod.descripcion}">
                </div>
                <div class="producto-body">
                    <h3 class="producto-titulo">${prod.descripcion}</h3>
                    <span class="producto-stock">Disponibles: ${prod.stock} un.</span>
                    <div class="producto-footer">
                        <span class="producto-precio">$${precioFormateado}</span>
                        <button class="btn-agregar" onclick="agregarAlCarrito(${prod.idproducto})">
                            <i class="fa-solid fa-cart-plus"></i> Añadir
                        </button>
                    </div>
                </div>
            </article>
            `;
        })
        .join("");
}

/* ================= CARRUSEL AUTOMÁTICO ================= */
function iniciarCarrusel() {
    const slides = document.querySelectorAll(".carousel-slide");
    const dotsContainer = document.getElementById("carouselDots");
    if (!slides.length || !dotsContainer) return;

    let indiceActual = 0;

    slides.forEach((_, idx) => {
        const dot = document.createElement("button");
        dot.className = idx === 0 ? "dot active" : "dot";
        dot.addEventListener("click", () => irASlide(idx));
        dotsContainer.appendChild(dot);
    });

    const dots = document.querySelectorAll(".dot");

    function irASlide(n) {
        slides[indiceActual].classList.remove("active");
        dots[indiceActual].classList.remove("active");
        indiceActual = (n + slides.length) % slides.length;
        slides[indiceActual].classList.add("active");
        dots[indiceActual].classList.add("active");
    }

    document.getElementById("prevSlide")?.addEventListener("click", () => irASlide(indiceActual - 1));
    document.getElementById("nextSlide")?.addEventListener("click", () => irASlide(indiceActual + 1));

    setInterval(() => irASlide(indiceActual + 1), 5000);
}

/* ================= CARRITO Y WHATSAPP ================= */
window.agregarAlCarrito = function (idproducto) {
    const producto = todosLosProductos.find((p) => p.idproducto === idproducto);
    if (!producto) return;

    const existente = carrito.find((item) => item.idproducto === idproducto);
    if (existente) {
        existente.cantidad += 1;
    } else {
        carrito.push({
            idproducto: producto.idproducto,
            descripcion: producto.descripcion,
            precio: Number(producto.precio),
            cantidad: 1
        });
    }

    guardarYActualizarCarrito();
};

window.cambiarCantidad = function (idproducto, delta) {
    const item = carrito.find((i) => i.idproducto === idproducto);
    if (!item) return;

    item.cantidad += delta;
    if (item.cantidad <= 0) {
        carrito = carrito.filter((i) => i.idproducto !== idproducto);
    }
    guardarYActualizarCarrito();
};

function guardarYActualizarCarrito() {
    localStorage.setItem("carritoAmbrosio", JSON.stringify(carrito));
    actualizarVistaCarrito();
}

function actualizarVistaCarrito() {
    const contador = document.getElementById("contadorCarrito");
    const lista = document.getElementById("listaCarrito");
    const totalEl = document.getElementById("totalCarrito");

    const totalUnidades = carrito.reduce((acc, item) => acc + item.cantidad, 0);
    if (contador) contador.textContent = totalUnidades;

    if (!lista || !totalEl) return;

    if (carrito.length === 0) {
        lista.innerHTML = `<p class="empty-cart">Tu carrito está vacío. ¡Agregá productos para comenzar!</p>`;
        totalEl.textContent = "$0,00";
        return;
    }

    let sumaTotal = 0;
    lista.innerHTML = carrito
        .map((item) => {
            const subtotal = item.precio * item.cantidad;
            sumaTotal += subtotal;
            return `
            <div class="cart-item">
                <div class="cart-item-info">
                    <h4>${item.descripcion}</h4>
                    <span>$${subtotal.toLocaleString("es-AR", { minimumFractionDigits: 2 })} ($${item.precio.toLocaleString("es-AR")} c/u)</span>
                </div>
                <div class="cart-qty-controls">
                    <button onclick="cambiarCantidad(${item.idproducto}, -1)">-</button>
                    <strong>${item.cantidad}</strong>
                    <button onclick="cambiarCantidad(${item.idproducto}, 1)">+</button>
                </div>
            </div>
            `;
        })
        .join("");

    totalEl.textContent = `$${sumaTotal.toLocaleString("es-AR", { minimumFractionDigits: 2 })}`;
}

function enviarPedidoWhatsApp() {
    if (carrito.length === 0) {
        alert("Tu carrito está vacío. Agregá algún producto primero.");
        return;
    }

    let mensaje = "Hola *Pollería y Despensa Ambrosio*! Quisiera realizar el siguiente pedido:\n\n";
    let total = 0;

    carrito.forEach((item) => {
        const subtotal = item.precio * item.cantidad;
        total += subtotal;
        mensaje += `• *${item.cantidad}x* ${item.descripcion} - $${subtotal.toLocaleString("es-AR", { minimumFractionDigits: 2 })} ($${item.precio.toLocaleString("es-AR")} c/u)\n`;
    });

    mensaje += `\n*TOTAL DE LA COMPRA: $${total.toLocaleString("es-AR", { minimumFractionDigits: 2 })}*`;

    const url = `https://wa.me/${TELEFONO_WHATSAPP}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, "_blank");
}

/* ==========================================================================
   LÓGICA DEL ADMINISTRADOR (administrador.html)
   ========================================================================== */
function inicializarAdmin() {
    const loginScreen = document.getElementById("loginScreen");
    const adminPanel = document.getElementById("adminPanel");
    const formLogin = document.getElementById("formLogin");
    const claveGuardada = sessionStorage.getItem("claveAdminAmbrosio");

    if (claveGuardada) {
        mostrarPanelAdmin();
    }

    formLogin.addEventListener("submit", async (e) => {
        e.preventDefault();
        const password = document.getElementById("inputClaveAdmin").value;
        const res = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password })
        });

        if (res.ok) {
            sessionStorage.setItem("claveAdminAmbrosio", password);
            mostrarPanelAdmin();
        } else {
            document.getElementById("loginError").textContent = "Contraseña incorrecta.";
        }
    });

    document.getElementById("btnCerrarSesion").addEventListener("click", () => {
        sessionStorage.removeItem("claveAdminAmbrosio");
        location.reload();
    });

    async function mostrarPanelAdmin() {
        loginScreen.classList.add("hidden");
        adminPanel.classList.remove("hidden");
        await cargarDatosAdmin();
    }

    // Agregar nuevo producto
    document.getElementById("formAgregarProducto").addEventListener("submit", async (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);

        const res = await fetch("/api/productos", {
            method: "POST",
            headers: {
                "x-admin-password": sessionStorage.getItem("claveAdminAmbrosio")
            },
            body: formData
        });

        const data = await res.json();
        if (res.ok) {
            alert("Producto agregado correctamente");
            e.target.reset();
            await cargarDatosAdmin();
        } else {
            alert(data.error || "Error al guardar");
        }
    });

    // Filtro en tabla admin
    document.getElementById("buscadorAdmin").addEventListener("input", (e) => {
        renderizarTablaAdmin(e.target.value.toLowerCase());
    });
}

async function cargarDatosAdmin() {
    const [resCat, resProd] = await Promise.all([
        fetch("/api/categorias"),
        fetch("/api/productos")
    ]);
    todasLasCategorias = await resCat.json();
    todosLosProductos = await resProd.json();

    const selectCat = document.getElementById("selectCategoriaAdmin");
    selectCat.innerHTML = todasLasCategorias
        .map((c) => `<option value="${c.idcategoria}">${c.descripcion}</option>`)
        .join("");

    renderizarTablaAdmin();
}

function renderizarTablaAdmin(filtro = "") {
    const tbody = document.getElementById("tablaProductosAdmin");
    const filtrados = todosLosProductos.filter((p) =>
        p.descripcion.toLowerCase().includes(filtro)
    );

    tbody.innerHTML = filtrados
        .map((prod) => {
            const imgSrc = prod.imagen ? `imagenes/${prod.imagen}` : "imagenes/logo.png";
            const opcionesCat = todasLasCategorias
                .map(
                    (c) =>
                        `<option value="${c.idcategoria}" ${
                            c.idcategoria === prod.categoria ? "selected" : ""
                        }>${c.descripcion}</option>`
                )
                .join("");

            return `
            <tr id="fila-${prod.idproducto}">
                <td>${prod.idproducto}</td>
                <td><img src="${imgSrc}" onerror="this.onerror=null;this.src='imagenes/logo.png'" class="thumb-admin"></td>
                <td><input type="text" class="edit-desc" value="${prod.descripcion}"></td>
                <td><select class="edit-cat">${opcionesCat}</select></td>
                <td><input type="number" step="0.01" class="edit-precio" value="${prod.precio}"></td>
                <td><input type="number" class="edit-stock" value="${prod.stock}"></td>
                <td><input type="file" class="edit-img" accept="image/*"></td>
                <td style="display:flex; gap:6px;">
                    <button class="btn-primary" style="padding:6px 10px;" onclick="guardarCambiosProducto(${prod.idproducto})" title="Guardar cambios">
                        <i class="fa-solid fa-floppy-disk"></i>
                    </button>
                    <button class="btn-danger" style="padding:6px 10px;" onclick="eliminarProducto(${prod.idproducto})" title="Eliminar">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
            `;
        })
        .join("");
}

window.guardarCambiosProducto = async function (id) {
    const fila = document.getElementById(`fila-${id}`);
    const formData = new FormData();
    formData.append("descripcion", fila.querySelector(".edit-desc").value);
    formData.append("categoria", fila.querySelector(".edit-cat").value);
    formData.append("precio", fila.querySelector(".edit-precio").value);
    formData.append("stock", fila.querySelector(".edit-stock").value);

    const archivoFoto = fila.querySelector(".edit-img").files[0];
    if (archivoFoto) {
        formData.append("imagen", archivoFoto);
    }

    const res = await fetch(`/api/productos/${id}`, {
        method: "PUT",
        headers: {
            "x-admin-password": sessionStorage.getItem("claveAdminAmbrosio")
        },
        body: formData
    });

    if (res.ok) {
        alert("Producto actualizado");
        await cargarDatosAdmin();
    } else {
        alert("Error al actualizar el producto");
    }
};

window.eliminarProducto = async function (id) {
    if (!confirm("¿Seguro que deseas eliminar este producto?")) return;

    const res = await fetch(`/api/productos/${id}`, {
        method: "DELETE",
        headers: {
            "x-admin-password": sessionStorage.getItem("claveAdminAmbrosio")
        }
    });

    if (res.ok) {
        await cargarDatosAdmin();
    } else {
        alert("Error al eliminar producto");
    }
};