document.addEventListener("DOMContentLoaded",async()=>{
 const menu=document.getElementById("menuBtn"),nav=document.getElementById("navLinks");if(menu&&nav)menu.onclick=()=>nav.classList.toggle("open");
 const y=document.getElementById("year");if(y)y.textContent=new Date().getFullYear();
 const list=document.getElementById("newsList"),cfg=window.SITE_CONFIG||{};
 const ready=cfg.supabaseUrl&&cfg.supabaseAnonKey&&!cfg.supabaseUrl.startsWith("ISI_")&&!cfg.supabaseAnonKey.startsWith("ISI_");
 if(!ready){if(list)list.innerHTML='<p class="hint">Berita desa akan ditampilkan setelah website dihubungkan dan admin menerbitkan berita pertama.</p>';return}
 try{const sb=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);const {data,error}=await sb.from("news").select("id,title,body,image_url,created_at").eq("published",true).order("created_at",{ascending:false});if(error)throw error;
 list.innerHTML=data.length?data.map(n=>`<article class="news-card">${n.image_url?`<img class="news-photo" src="${esc(n.image_url)}" alt="">`:'<div class="news-art">✦</div>'}<div class="news-body"><span class="tag">${new Date(n.created_at).toLocaleDateString("id-ID")}</span><h3>${esc(n.title)}</h3><p>${esc(n.body).replace(/\n/g,"<br>")}</p></div></article>`).join(""):'<p class="hint">Belum ada berita atau pengumuman.</p>';
 }catch(e){list.innerHTML='<p class="hint">Berita belum dapat dimuat. Pengelola perlu memeriksa pengaturan website.</p>';console.error(e)}
});
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
