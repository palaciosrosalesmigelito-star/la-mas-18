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
function renderMedia(p) {
 const mime=p.mime_type||"image/jpeg", url=escapeHtml(p.url);
 let preview="";
 if(mime.startsWith("image/")) preview='<img src="'+url+'" alt="'+escapeHtml(p.title)+'" loading="lazy">';
 else if(mime.startsWith("video/")) preview='<video src="'+url+'" controls playsinline preload="metadata"></video>';
 else if(mime.startsWith("audio/")) preview='<div class="file-preview">♫ AUDIO</div><audio src="'+url+'" controls preload="none"></audio>';
 else preview='<div class="file-preview">'+(mime==="application/pdf"?"PDF":"DOCUMENTO / ZIP")+'</div>';
 return '<article class="photo-card">'+preview+'<div class="photo-info"><strong>'+escapeHtml(p.title)+'</strong><small>'+escapeHtml(p.category)+' · por '+escapeHtml(p.creator)+'</small><a class="text-button" href="'+escapeHtml(p.downloadUrl)+'">Descargar '+escapeHtml(p.original_name||"archivo")+'</a></div></article>';
}
function renderPhotos(photos) {
 const grid=$("#galleryGrid");
 if(!photos.length){grid.innerHTML='<p class="muted">Todavía no hay archivos aprobados.</p>';return;}
 grid.innerHTML=photos.map(renderMedia).join("");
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
  section.querySelector("#pendingGrid").innerHTML=items.map(p=>{const m=p.mime_type||"image/jpeg";const preview=m.startsWith("image/")?'<img src="'+p.url+'" alt="">':m.startsWith("video/")?'<video src="'+p.url+'" controls playsinline></video>':m.startsWith("audio/")?'<audio src="'+p.url+'" controls></audio>':'<div class="file-preview">'+escapeHtml(p.original_name||"ARCHIVO")+'</div>';return '<article class="photo-card">'+preview+'<div class="photo-info"><strong>'+escapeHtml(p.title)+'</strong><small>'+escapeHtml(p.email)+'</small><p><a class="text-button" href="'+p.downloadUrl+'">Descargar</a></p><p><button class="primary" data-id="'+p.id+'" data-action="approve">Aprobar</button> <button class="outline" data-id="'+p.id+'" data-action="reject">Rechazar</button></p></div></article>';}).join("");
  section.onclick=async e=>{const b=e.target.closest("button[data-id]");if(!b)return;await api(`/api/admin/photos/${b.dataset.id}/${b.dataset.action}`,{method:"POST"});section.remove();loadPhotos();};
 }catch{}
}
(async()=>{try{const d=await api("/api/me");currentUser=d.user;renderAccount();}catch{}await loadPhotos();})();