const $ = selector => document.querySelector(selector);
const ageGate = $("#ageGate");
const authDialog = $("#authDialog");
let mode = "login";
let currentUser = null;
let allPhotos = [];

$("#enterBtn").addEventListener("click", () => {
  sessionStorage.setItem("ageConfirmed", "yes");
  ageGate.classList.add("hidden");
});
$("#leaveBtn").addEventListener("click", () => {
  document.body.innerHTML = "<main class='exit-message'><h1>Acceso no disponible</h1></main>";
});
if (sessionStorage.getItem("ageConfirmed") === "yes") ageGate.classList.add("hidden");

function openAuth(nextMode) {
  mode = nextMode;
  $("#authTitle").textContent = mode === "login" ? "Iniciar sesión" : "Crear cuenta";
  $("#nameField").classList.toggle("hidden", mode === "login");
  $("#adultField").classList.toggle("hidden", mode === "login");
  $("#nameField input").required = mode === "register";
  $("#adultField input").required = mode === "register";
  $("#switchAuth").textContent = mode === "login" ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Inicia sesión";
  $("#authMessage").textContent = "";
  $("#authForm").reset();
  authDialog.showModal();
}
$("#loginOpen").addEventListener("click", () => openAuth("login"));
$("#registerOpen").addEventListener("click", () => openAuth("register"));
$("#closeDialog").addEventListener("click", () => authDialog.close());
$("#switchAuth").addEventListener("click", () => openAuth(mode === "login" ? "register" : "login"));

async function api(url, options = {}) {
  const response = await fetch(url, { credentials: "same-origin", ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Error en la solicitud.");
  return data;
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}
function renderAccount() {
  const area = $("#accountArea");
  if (!currentUser) {
    area.innerHTML = '<button class="outline" id="loginOpen2" type="button">Iniciar sesión</button><button class="primary" id="registerOpen2" type="button">Crear cuenta</button>';
    $("#loginOpen2").addEventListener("click", () => openAuth("login"));
    $("#registerOpen2").addEventListener("click", () => openAuth("register"));
    return;
  }
  area.innerHTML = '<span class="account-greeting">Hola, ' + escapeHtml(currentUser.displayName) + '</span><button class="outline" id="logoutBtn" type="button">Salir</button>';
  $("#logoutBtn").addEventListener("click", async () => {
    try { await api("/api/logout", { method: "POST" }); currentUser = null; renderAccount(); }
    catch (error) { alert(error.message); }
  });
  if (currentUser.isAdmin) loadPending();
}
function renderMedia(photo) {
  const mime = photo.mime_type || "image/jpeg";
  const url = escapeHtml(photo.url);
  let preview;
  if (mime.startsWith("image/")) {
    preview = '<img class="media-image" src="' + url + '" alt="' + escapeHtml(photo.title) + '" loading="lazy">';
  } else if (mime.startsWith("video/")) {
    preview = '<video class="media-video" src="' + url + '" controls playsinline preload="metadata"></video>';
  } else if (mime.startsWith("audio/")) {
    preview = '<div class="file-preview">♫ AUDIO</div><audio src="' + url + '" controls preload="none"></audio>';
  } else {
    preview = '<div class="file-preview">' + (mime === "application/pdf" ? "PDF" : "ARCHIVO") + '</div>';
  }
  return '<article class="photo-card">' + preview +
    '<div class="photo-info"><strong>' + escapeHtml(photo.title) + '</strong>' +
    '<small>' + escapeHtml(photo.category) + ' · por ' + escapeHtml(photo.creator) + '</small>' +
    '<a class="text-button download-link" href="' + escapeHtml(photo.downloadUrl) + '" download>Descargar archivo</a></div></article>';
}
function renderPhotos(photos) {
  const grid = $("#galleryGrid");
  if (!photos.length) {
    grid.innerHTML = '<div class="empty-gallery"><img src="/assets/gallery-empty.svg" alt="" width="180" height="140"><div><strong>La galería aún está vacía</strong><p>Cuando una publicación sea aprobada, aparecerá aquí.</p></div></div>';
    return;
  }
  grid.innerHTML = photos.map(renderMedia).join("");
  grid.querySelectorAll(".media-image").forEach(img => {
    img.addEventListener("error", () => {
      img.classList.add("broken-image");
      img.src = "/assets/file-placeholder.svg";
      img.alt = "Vista previa no disponible";
    }, { once: true });
  });
}
async function loadPhotos() {
  try { allPhotos = await api("/api/photos"); renderPhotos(allPhotos); }
  catch (error) { $("#galleryGrid").textContent = error.message; }
}
$("#search").addEventListener("input", event => {
  const query = event.target.value.toLowerCase().trim();
  renderPhotos(allPhotos.filter(photo =>
    (photo.title + " " + photo.category + " " + photo.creator).toLowerCase().includes(query)
  ));
});

$("#authForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const values = new FormData(form);
  const password = values.get("password");
  if (typeof password !== "string" || password.length === 0) {
    $("#authMessage").textContent = "Ingresa una contraseña.";
    return;
  }
  const body = { email: values.get("email"), password };
  if (mode === "register") {
    body.displayName = values.get("displayName");
    body.confirmAdult = values.get("confirmAdult") === "on";
  }
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  submit.textContent = "Procesando…";
  try {
    const result = await api("/api/" + (mode === "login" ? "login" : "register"), {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
    });
    currentUser = result.user;
    authDialog.close();
    renderAccount();
    form.reset();
  } catch (error) {
    $("#authMessage").textContent = error.message;
  } finally {
    submit.disabled = false;
    submit.textContent = "Continuar";
  }
});

$("#uploadForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!currentUser) { openAuth("login"); $("#uploadMessage").textContent = "Inicia sesión antes de publicar."; return; }
  const form = event.currentTarget;
  const file = form.querySelector('input[type="file"]').files[0];
  if (!file) { $("#uploadMessage").textContent = "Selecciona un archivo."; return; }
  if (file.size > 25 * 1024 * 1024) { $("#uploadMessage").textContent = "El archivo supera el máximo de 25 MB."; return; }
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  submit.textContent = "Subiendo…";
  try {
    const result = await api("/api/photos", { method: "POST", body: new FormData(form) });
    $("#uploadMessage").textContent = result.message;
    form.reset();
  } catch (error) {
    $("#uploadMessage").textContent = error.message;
  } finally {
    submit.disabled = false;
    submit.textContent = "Enviar archivo para revisión";
  }
});

let pendingSectionCreated = false;
async function loadPending() {
  if (pendingSectionCreated) return;
  try {
    const items = await api("/api/admin/pending");
    if (!items.length) return;
    pendingSectionCreated = true;
    const section = document.createElement("section");
    section.className = "section admin-section";
    section.innerHTML = '<div class="eyebrow">ADMINISTRACIÓN</div><h2>Publicaciones pendientes</h2><div class="gallery-grid" id="pendingGrid"></div>';
    document.querySelector("main").prepend(section);
    section.querySelector("#pendingGrid").innerHTML = items.map(item => {
      const mime = item.mime_type || "image/jpeg";
      const media = mime.startsWith("image/") ? '<img class="media-image" src="' + escapeHtml(item.url) + '" alt="" loading="lazy">' :
        mime.startsWith("video/") ? '<video class="media-video" src="' + escapeHtml(item.url) + '" controls playsinline></video>' :
        mime.startsWith("audio/") ? '<audio src="' + escapeHtml(item.url) + '" controls></audio>' :
        '<div class="file-preview">' + escapeHtml(item.original_name || "ARCHIVO") + '</div>';
      return '<article class="photo-card">' + media + '<div class="photo-info"><strong>' + escapeHtml(item.title) + '</strong><small>' +
        escapeHtml(item.email) + '</small><a class="text-button" href="' + escapeHtml(item.downloadUrl) + '">Descargar</a>' +
        '<div class="admin-actions"><button class="primary" data-id="' + item.id + '" data-action="approve" type="button">Aprobar</button>' +
        '<button class="outline" data-id="' + item.id + '" data-action="reject" type="button">Rechazar</button></div></div></article>';
    }).join("");
    section.addEventListener("click", async event => {
      const button = event.target.closest("button[data-id]");
      if (!button) return;
      button.disabled = true;
      try {
        await api("/api/admin/photos/" + button.dataset.id + "/" + button.dataset.action, { method: "POST" });
        button.closest(".photo-card").remove();
        allPhotos = await api("/api/photos");
        renderPhotos(allPhotos);
      } catch (error) { alert(error.message); button.disabled = false; }
    });
  } catch (error) { console.error("No se pudo cargar la moderación:", error); }
}

(async () => {
  try { const result = await api("/api/me"); currentUser = result.user; renderAccount(); }
  catch (error) { console.error(error); }
  await loadPhotos();
})();
