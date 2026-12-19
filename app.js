document.addEventListener("DOMContentLoaded", async () => {
  const menu = document.getElementById("menuBtn");
  const nav = document.getElementById("navLinks");

  if (menu && nav) {
    menu.onclick = () => nav.classList.toggle("open");
  }

  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  const cfg = window.SITE_CONFIG || {};
  const ready =
    cfg.supabaseUrl &&
    cfg.supabaseAnonKey &&
    !cfg.supabaseUrl.startsWith("ISI_") &&
    !cfg.supabaseAnonKey.startsWith("ISI_");

  const newsList = document.getElementById("newsList");

  if (!ready || !window.supabase) {
    if (newsList) {
      newsList.innerHTML =
        '<p class="hint">Berita desa akan ditampilkan setelah website terhubung dengan Supabase.</p>';
    }

    const msg = document.getElementById("apbdesPublicMessage");
    if (msg) msg.textContent = "Data APBDes belum dapat dimuat.";
    return;
  }

  const sb = window.supabase.createClient(
    cfg.supabaseUrl,
    cfg.supabaseAnonKey
  );

  await loadNews(sb);
  await loadApbdes(sb);
  await loadGallery(sb);
  await loadPotentials(sb);
  await loadVillageData(sb);
  await loadProfile(sb);
});


async function loadPotentials(sb) {
  const box = document.getElementById("publicPotentials");
  if (!box) return;
  try {
    const { data, error } = await sb.from("potentials")
      .select("id,title,description,image_url")
      .order("created_at", { ascending: false });
    if (error) throw error;
    if (!data || !data.length) {
      box.innerHTML = '<p class="hint">Informasi potensi desa sedang disiapkan.</p>';
      return;
    }
    box.innerHTML = data.map(item => `
      <article class="info-card">
        ${item.image_url ? `<img src="${esc(item.image_url)}" alt="${esc(item.title)}" loading="lazy" style="width:100%;height:190px;object-fit:cover;border-radius:14px;margin-bottom:12px">` : '<div class="icon">🌿</div>'}
        <h3>${esc(item.title)}</h3>
        <p>${esc(item.description || "")}</p>
      </article>`).join("");
  } catch (e) {
    box.innerHTML = '<p class="hint">Potensi desa belum dapat dimuat.</p>';
    console.error("Gagal memuat potensi desa:", e);
  }
}

async function loadNews(sb) {
  const list = document.getElementById("newsList");
  if (!list) return;

  try {
    const { data: news, error } = await sb
      .from("news")
      .select("id,title,body,image_url,created_at")
      .eq("published", true)
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!news || news.length === 0) {
      list.innerHTML =
        '<p class="hint">Belum ada berita atau pengumuman.</p>';
      return;
    }

    const ids = news.map(n => n.id);

    const { data: media, error: mediaError } = await sb
      .from("news_media")
      .select("id,news_id,media_type,media_url,caption")
      .in("news_id", ids);

    if (mediaError) throw mediaError;

    list.innerHTML = news.map(n => {
      const items = (media || []).filter(m => m.news_id === n.id);

      const extraImages = items
        .filter(m => m.media_type === "image")
        .map(m => `
          <img
            class="news-photo"
            src="${esc(m.media_url)}"
            alt="${esc(m.caption || n.title)}"
            loading="lazy"
          >
        `).join("");

      const videos = items
        .filter(m => m.media_type === "video")
        .map(m => `
          <video
            controls
            playsinline
            preload="metadata"
            style="width:100%;max-height:420px;border-radius:12px;margin-top:12px"
          >
            <source src="${esc(m.media_url)}">
            Browser Anda belum mendukung pemutar video.
          </video>
        `).join("");

      return `
        <article class="news-card">
          ${n.image_url
            ? `<img class="news-photo" src="${esc(n.image_url)}" alt="${esc(n.title)}">`
            : '<div class="news-art">✦</div>'}

          <div class="news-body">
            <span class="tag">
              ${new Date(n.created_at).toLocaleDateString("id-ID")}
            </span>

            <h3>${esc(n.title)}</h3>
            <p>${esc(n.body).replace(/\n/g, "<br>")}</p>

            ${extraImages}
            ${videos}
          </div>
        </article>
      `;
    }).join("");

  } catch (e) {
    list.innerHTML =
      '<p class="hint">Berita belum dapat dimuat. Pengelola perlu memeriksa pengaturan website.</p>';
    console.error(e);
  }
}

async function loadApbdes(sb) {
  const message = document.getElementById("apbdesPublicMessage");
  const list = document.getElementById("apbdesPublicList");

  if (!message || !list) return;

  try {
    const { data, error } = await sb
      .from("apbdes")
      .select("bidang,anggaran,realisasi,tampil_nominal")
      .order("id");

    if (error) throw error;

    if (!data || data.length === 0) {
      message.textContent = "Data APBDes belum tersedia.";
      return;
    }

    const showNominal = data.some(row => row.tampil_nominal === true);

    const rupiah = value =>
      new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
      }).format(Number(value || 0));

    message.textContent = "Persentase realisasi anggaran setiap bidang.";

    list.innerHTML = data.map(row => {
      const anggaran = Number(row.anggaran || 0);
      const realisasi = Number(row.realisasi || 0);
      const persen = anggaran > 0 ? realisasi / anggaran * 100 : 0;
      const lebar = Math.min(Math.max(persen, 0), 100);

      return `
        <div style="margin:22px 0">
          <div style="font-weight:700;margin-bottom:8px">
            ${esc(row.bidang)}
          </div>

          <div style="display:flex;justify-content:space-between;gap:10px;margin-bottom:7px">
            <span class="hint">Realisasi anggaran</span>
            <strong>${persen.toFixed(2)}%</strong>
          </div>

          <div style="height:13px;background:#edf2ee;border-radius:20px;overflow:hidden">
            <div style="height:100%;width:${lebar}%;background:linear-gradient(90deg,#1d6a50,#75b58c);border-radius:20px"></div>
          </div>

          ${showNominal ? `
            <p class="hint" style="margin-top:8px">
              Anggaran: ${rupiah(anggaran)}<br>
              Realisasi: ${rupiah(realisasi)}
            </p>
          ` : ""}
        </div>
      `;
    }).join("");
  } catch (e) {
    message.textContent = "Data APBDes belum dapat dimuat. Silakan periksa pengaturan Supabase.";
    console.error(e);
  }
}

async function loadGallery(sb) {
  const gallery = document.getElementById("publicGallery");
  if (!gallery) return;

  try {
    const { data, error } = await sb
      .from("gallery")
      .select("id,title,description,image_url,created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!data || data.length === 0) {
      gallery.innerHTML = "";
      return;
    }

    gallery.innerHTML = data.map(photo => `
      <figure>
        <img src="${esc(photo.image_url)}" alt="${esc(photo.title)}" loading="lazy">
        <figcaption>
          <b>${esc(photo.title)}</b>
          <span>${esc(photo.description || "")}</span>
        </figcaption>
      </figure>
    `).join("");
  } catch (e) {
    gallery.innerHTML =
      '<p class="hint">Galeri foto belum dapat dimuat.</p>';
    console.error("Gagal memuat galeri:", e);
  }
}


async function loadVillageData(sb){
  const section=document.getElementById("data");if(!section)return;
  try{
    const {data,error}=await sb.from("village_data").select("*").eq("id",1).maybeSingle();
    if(error)throw error;if(!data)return;
    const tiles=section.querySelectorAll(".data-tile strong");
    [data.total_population,data.households,data.area_ha,data.elevation_m,data.rw_count,data.rt_count].forEach((n,i)=>{if(tiles[i])tiles[i].textContent=Number(n).toLocaleString("id-ID");});
    const pop=section.querySelectorAll(".pop-line b");
    [data.male_population,data.female_population,data.total_population].forEach((n,i)=>{if(pop[i])pop[i].textContent=Number(n).toLocaleString("id-ID")+" jiwa";});
    const rows=section.querySelectorAll(".job-row"),jobs=Array.isArray(data.occupations)?data.occupations:[];
    const max=Math.max(1,...jobs.map(j=>Number(j.count)||0));
    rows.forEach((row,i)=>{const j=jobs[i];if(!j)return;const s=row.querySelector("span"),f=row.querySelector(".job-fill"),b=row.querySelector("b");if(s)s.textContent=j.name;if(f)f.style.width=((Number(j.count)||0)/max*100)+"%";if(b)b.textContent=Number(j.count||0).toLocaleString("id-ID");});
    const note=section.querySelector(".data-note");if(note)note.textContent="Jumlah kategori pekerjaan: "+jobs.reduce((sum,j)=>sum+(Number(j.count)||0),0).toLocaleString("id-ID")+" orang. Angka ini merupakan jumlah kategori yang tercatat, bukan total seluruh penduduk.";
  }catch(e){console.error("Gagal memuat data wilayah:",e);}
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}


async function loadProfile(sb) {
  try {
    const { data, error } = await sb
      .from("profile")
      .select("history,vision,mission,address")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw error;
    if (!data) return;

    const history = document.getElementById("profileHistoryPublic");
    const vision = document.getElementById("profileVisionPublic");
    const mission = document.getElementById("profileMissionPublic");
    const address = document.getElementById("profileAddressPublic");

    if (history && data.history) history.innerHTML = esc(data.history).replace(/\\n/g, "<br>");
    if (vision && data.vision) vision.textContent = data.vision;
    if (mission && data.mission) mission.textContent = data.mission;
    if (address && data.address) address.textContent = data.address;
  } catch (e) {
    console.error("Gagal memuat profil desa:", e);
  }
}
