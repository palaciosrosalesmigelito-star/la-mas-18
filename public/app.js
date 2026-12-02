const $ = s => document.querySelector(s);
const ageGate = $("#ageGate"), authDialog = $("#authDialog");
let mode = "login", currentUser = null, allPhotos = [];
$("#enterBtn").onclick = () => { sessionStorage.setItem("ageConfirmed","yes"); ageGate.classList.add("hidden"); };
$("#leaveBtn").onclick = () => { document.body.innerHTML = "<main style='padding:4rem;text-align:center'><h1>Acceso no disponible</h1></main>"; };
if (sessionStorage.getItem("ageConfirmed") === "yes") ageGate.classList.add("hidden");
function openAuth(nextMode) {
 mode = nextMode; $("#authTitle").textContent = mode === "login" ? "Iniciar sesión" : "Crear cuenta";
 $("#nameField").classList.toggle("hidden", mode === "login");
 $("#adultField").classList.toggle("hidden", mode === "login");
 $("#switchAuth").textContent = mode === "login" ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Inicia sesión";
 $("#authMessage").textContent = ""; authDialog.showModal();
}
$("#loginOpen").onclick = () => openAuth("login");
$("#registerOpen").onclick = () => openAuth("register");
$("#closeDialog").onclick = () => authDialog.close();
$("#switchAuth").onclick = () => openAuth(mode === "login" ? "register" : "login");
async function api(url, options={}) {
 const r = await fetch(url, options); const data = await r.json().catch(()=>({}));
 if (!r.ok) throw new Error(data.error || "Error en la solicitud.");
 return data;
}
function renderAccount() {
 const area = $("#accountArea");
 if (!currentUser) { area.innerHTML = '<button class="outline" id="loginOpen2">Iniciar sesión</button><button class="primary" id="registerOpen2">Crear cuenta</button>'; $("#loginOpen2").onclick=()=>openAuth("login"); $("#registerOpen2").onclick=()=>openAuth("register"); return; }
 area.innerHTML = `<span style="align-self:center;color:#aaa;font-size:13px">Hola, ${escapeHtml(currentUser.displayName)}</span><button class="outline" id="logoutBtn">Salir</button>`;
 $("#logoutBtn").onclick = async()=>{ await api("/api/logout",{method:"POST"}); currentUser=null; renderAccount(); };
 if(currentUser.isAdmin) loadPending();
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function renderPhotos(photos) {
 const grid=$("#galleryGrid");
 if(!photos.length){grid.innerHTML='<p class="muted">Todavía no hay fotografías aprobadas.</p>';return;}
 grid.innerHTML=photos.map(p=>`<article class="photo-card"><img src="${p.url}" alt="${escapeHtml(p.title)}" loading="lazy"><div class="photo-info"><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(p.category)} · por ${escapeHtml(p.creator)}</small></div></article>`).join("");
}
async function loadPhotos(){try{allPhotos=await api("/api/photos");renderPhotos(allPhotos);}catch(e){$("#galleryGrid").textContent=e.message;}}
$("#search").addEventListener("input",e=>{const q=e.target.value.toLowerCase();renderPhotos(allPhotos.filter(p=>(p.title+" "+p.category+" "+p.creator).toLowerCase().includes(q)));});
$("#authForm").onsubmit = async e => {
 e.preventDefault(); const f=new FormData(e.target);
 const body={email:f.get("email"),password:f.get("password")};
 if(mode==="register"){body.displayName=f.get("displayName");body.confirmAdult=f.get("confirmAdult")==="on";}
 try{const d=await api("/api/"+(mode==="login"?"login":"register"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});currentUser=d.user;authDialog.close();renderAccount();}
 catch(err){$("#authMessage").textContent=err.message;}
};
$("#uploadForm").onsubmit = async e => {
 e.preventDefault(); if(!currentUser){openAuth("login");$("#uploadMessage").textContent="Inicia sesión antes de publicar.";return;}
 const f=new FormData(e.target); if(f.get("consent")!=="on"){return;}
 try{const d=await api("/api/photos",{method:"POST",body:f});$("#uploadMessage").textContent=d.message;e.target.reset();}
 catch(err){$("#uploadMessage").textContent=err.message;}
};
async function loadPending(){
 try{
  const items=await api("/api/admin/pending"); if(!items.length)return;
  const section=document.createElement("section");section.className="section";section.innerHTML='<div class="eyebrow">ADMINISTRACIÓN</div><h2>Publicaciones pendientes</h2><div class="gallery-grid" id="pendingGrid"></div>';document.querySelector("main").prepend(section);
  section.querySelector("#pendingGrid").innerHTML=items.map(p=>`<article class="photo-card"><img src="${p.url}" alt=""><div class="photo-info"><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(p.email)}</small><p><button class="primary" data-id="${p.id}" data-action="approve">Aprobar</button> <button class="outline" data-id="${p.id}" data-action="reject">Rechazar</button></p></div></article>`).join("");
  section.onclick=async e=>{const b=e.target.closest("button[data-id]");if(!b)return;await api(`/api/admin/photos/${b.dataset.id}/${b.dataset.action}`,{method:"POST"});section.remove();loadPhotos();};
 }catch{}
}
(async()=>{try{const d=await api("/api/me");currentUser=d.user;renderAccount();}catch{}await loadPhotos();})();