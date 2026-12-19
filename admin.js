document.addEventListener("DOMContentLoaded", () => {
  const cfg = window.SITE_CONFIG || {};
  const ready =
    cfg.supabaseUrl &&
    cfg.supabaseAnonKey &&
    !cfg.supabaseUrl.startsWith("ISI_") &&
    !cfg.supabaseAnonKey.startsWith("ISI_");

  const $ = id => document.getElementById(id);

  // Navigasi tab pada halaman admin
  document.querySelectorAll(".tabs [data-tab]").forEach(tab => {
    tab.addEventListener("click", () => {
      const targetId = tab.dataset.tab;
      document.querySelectorAll(".tabs [data-tab]").forEach(item => {
        item.classList.toggle("active", item === tab);
      });
      document.querySelectorAll(".tab-panel").forEach(panel => {
        panel.hidden = panel.id !== targetId;
      });
    });
  });
  const notice = $("setupNotice");
  const login = $("loginPanel");
  const dash = $("dashboard");

  if (!ready) {
    $("loginMessage").textContent =
      "Hubungkan Supabase terlebih dahulu melalui config.js.";
    return;
  }

  const sb = window.supabase.createClient(
    cfg.supabaseUrl,
    cfg.supabaseAnonKey
  );

  notice.hidden = true;

  // Pasang penyimpanan profil sejak awal agar tidak terhalang fitur admin lain.
  const profileSaveButton = $("saveProfile");
  if (profileSaveButton) {
    profileSaveButton.addEventListener("click", async () => {
      const message = $("profileMessage");
      profileSaveButton.disabled = true;
      message.textContent = "Menyimpan profil...";
      try {
        const { error } = await sb.from("profile").upsert({
          id: 1,
          history: $("profileHistory").value.trim(),
          vision: $("profileVision").value.trim(),
          mission: $("profileMission").value.trim(),
          address: $("profileAddress").value.trim(),
          updated_at: new Date().toISOString()
        }, { onConflict: "id" });
        if (error) throw error;
        message.textContent = "Profil desa berhasil disimpan.";
      } catch (e) {
        message.textContent = "Gagal menyimpan profil: " + (e.message || "Periksa pengaturan Supabase.");
      } finally {
        profileSaveButton.disabled = false;
      }
    });
  }

  const bidangApbdes = [
    "Penyelenggaraan Pemerintahan Desa",
    "Pelaksanaan Pembangunan Desa",
    "Pembinaan Kemasyarakatan",
    "Pemberdayaan Masyarakat",
    "Penanggulangan Bencana, Keadaan Darurat, dan Mendesak Desa"
  ];

  const status = msg => $("loginMessage").textContent = msg;

  async function refresh() {
    const { data: { user } } = await sb.auth.getUser();

    if (!user) {
      dash.hidden = true;
      login.hidden = false;
      return;
    }

    login.hidden = true;
    dash.hidden = false;
    $("adminEmail").textContent = "Login sebagai " + user.email;

    await loadNews();
    await loadApbdes();
    await loadGallery();
    await loadPotentials();
    await loadVillageData();
    await loadProfile();
  }

  async function loadNews() {
    const { data, error } = await sb
      .from("news")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      $("adminNews").textContent = "Gagal memuat berita.";
      return;
    }

    $("adminNews").innerHTML = data.length
      ? data.map(n => `
        <article class="admin-news-item">
          <b>${esc(n.title)}</b>
          <p>${esc(n.body)}</p>
          <small>
            ${n.published ? "Tayang untuk publik" : "Belum tayang"}
            · ${new Date(n.created_at).toLocaleString("id-ID")}
          </small>
          <div class="row-actions">
          <button class="btn small outline" data-edit="${n.id}">
  Edit
</button>
            <button class="btn small outline"
              data-toggle="${n.id}" data-state="${n.published}">
              ${n.published ? "Sembunyikan" : "Terbitkan"}
            </button>
            <button class="btn small danger" data-delete="${n.id}">
              Hapus
            </button>
          </div>
        </article>
      `).join("")
      : '<p class="hint">Belum ada berita.</p>';
  }

  async function loadApbdes() {
    const form = $("apbdesForm");
    form.innerHTML = '<p class="hint">Memuat data APBDes...</p>';

    const { data, error } = await sb
      .from("apbdes")
      .select("*")
      .order("id");

    if (error) {
      form.innerHTML =
        '<p class="hint">Data APBDes gagal dimuat. Periksa tabel dan izin Supabase.</p>';
      $("apbdesMessage").textContent = error.message;
      return;
    }

    const rows = data || [];
    const tampil = rows.length ? Boolean(rows[0].tampil_nominal) : false;
    $("apbdesShowNominal").checked = tampil;

    form.innerHTML = bidangApbdes.map((nama, i) => {
      const row = rows.find(item => item.bidang === nama) || {};
      const anggaran = Number(row.anggaran || 0);
      const realisasi = Number(row.realisasi || 0);
      const persen = anggaran > 0 ? realisasi / anggaran * 100 : 0;

      return `
        <div class="apbdes-item">
          <h3>${i + 1}. ${esc(nama)}</h3>

          <label for="apbAnggaran${i}">Anggaran (Rp)</label>
          <input
            id="apbAnggaran${i}"
            type="text"
            inputmode="numeric"
            min="0"
            step="1"
            value="${anggaran}"
          >

          <label for="apbRealisasi${i}">Realisasi (Rp)</label>
          <input
            id="apbRealisasi${i}"
            type="text"
            inputmode="numeric"
            min="0"
            step="1"
            value="${realisasi}"
          >

          <p class="hint">
            Persentase realisasi saat ini:
            <b>${persen.toFixed(2)}%</b>
          </p>
        </div>
      `;
    }).join("");
  }

  // =====================================
  // FITUR KELOLA GALERI FOTO
  // =====================================

  let editingGalleryId = null;
  let editingGalleryOldUrl = "";

  async function loadGallery() {
    const box = $("adminGallery");
    if (!box) return;

    const { data, error } = await sb
      .from("gallery")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      box.textContent = "Galeri gagal dimuat: " + error.message;
      return;
    }

    box.innerHTML = (data || []).length
      ? data.map(item => `
        <article class="admin-news-item">
          <img src="${esc(item.image_url)}" alt="${esc(item.title)}"
            style="width:100%;max-width:260px;height:160px;object-fit:cover;border-radius:10px">
          <b>${esc(item.title)}</b>
          <p>${esc(item.description || "")}</p>
          <div class="row-actions">
            <button class="btn small outline" data-gallery-edit="${item.id}">Edit</button>
            <button class="btn small danger" data-gallery-delete="${item.id}">Hapus</button>
          </div>
        </article>
      `).join("")
      : '<p class="hint">Belum ada foto galeri.</p>';
  }

  function galleryStoragePath(url) {
    const marker = "/storage/v1/object/public/gallery-images/";
    const position = String(url || "").indexOf(marker);
    return position < 0
      ? null
      : decodeURIComponent(String(url).slice(position + marker.length));
  }

  $("addGallery").onclick = async () => {
    const button = $("addGallery");
    const title = $("galleryTitle").value.trim();
    const description = $("galleryDescription").value.trim();
    const file = $("galleryImage").files[0];

    if (!title) {
      $("galleryMessage").textContent = "Judul foto wajib diisi.";
      return;
    }

    if (!editingGalleryId && !file) {
      $("galleryMessage").textContent = "Silakan pilih foto terlebih dahulu.";
      return;
    }

    if (file && (file.size > 5 * 1024 * 1024 ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
      $("galleryMessage").textContent =
        "Gunakan foto JPG, PNG, atau WebP maksimal 5 MB.";
      return;
    }

    button.disabled = true;
    $("galleryMessage").textContent = "Menyimpan foto...";

    try {
      let newImageUrl = "";
      let newStoragePath = "";

      if (file) {
        const ext = file.name.split(".").pop().toLowerCase();
        newStoragePath = crypto.randomUUID() + "." + ext;

        const upload = await sb.storage
          .from("gallery-images")
          .upload(newStoragePath, file);

        if (upload.error) throw upload.error;

        newImageUrl = sb.storage
          .from("gallery-images")
          .getPublicUrl(newStoragePath).data.publicUrl;
      }

      let result;

      if (editingGalleryId) {
        const values = { title, description };
        if (newImageUrl) values.image_url = newImageUrl;

        result = await sb.from("gallery")
          .update(values)
          .eq("id", editingGalleryId);

        if (result.error) {
          if (newStoragePath) {
            await sb.storage.from("gallery-images").remove([newStoragePath]);
          }
          throw result.error;
        }

        if (newImageUrl && editingGalleryOldUrl) {
          const oldPath = galleryStoragePath(editingGalleryOldUrl);
          if (oldPath) {
            await sb.storage.from("gallery-images").remove([oldPath]);
          }
        }

        $("galleryMessage").textContent =
          "Perubahan foto berhasil disimpan.";
      } else {
        result = await sb.from("gallery").insert({
          title,
          description,
          image_url: newImageUrl
        });

        if (result.error) {
          if (newStoragePath) {
            await sb.storage.from("gallery-images").remove([newStoragePath]);
          }
          throw result.error;
        }

        $("galleryMessage").textContent =
          "Foto berhasil ditambahkan ke galeri.";
      }

      editingGalleryId = null;
      editingGalleryOldUrl = "";
      $("galleryTitle").value = "";
      $("galleryDescription").value = "";
      $("galleryImage").value = "";
      button.textContent = "Tambah Foto";

      await loadGallery();

    } catch (e) {
      $("galleryMessage").textContent =
        "Gagal menyimpan foto: " +
        (e.message || "Periksa pengaturan Supabase.");
    } finally {
      button.disabled = false;
    }
  };

  $("adminGallery").addEventListener("click", async e => {
    const edit = e.target.closest("[data-gallery-edit]");
    const del = e.target.closest("[data-gallery-delete]");

    if (edit) {
      const { data, error } = await sb.from("gallery")
        .select("*")
        .eq("id", edit.dataset.galleryEdit)
        .single();

      if (error || !data) {
        $("galleryMessage").textContent = "Data foto gagal dibuka.";
        return;
      }

      editingGalleryId = data.id;
      editingGalleryOldUrl = data.image_url || "";

      $("galleryTitle").value = data.title || "";
      $("galleryDescription").value = data.description || "";
      $("galleryImage").value = "";
      $("addGallery").textContent = "Simpan Perubahan";

      $("galleryMessage").textContent =
        "Ubah judul atau keterangan. Pilih foto baru jika ingin mengganti fotonya.";

      $("galleryTitle").scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    }

    if (del) {
      if (!confirm("Hapus foto galeri ini?")) return;

      const { data, error: readError } = await sb.from("gallery")
        .select("image_url")
        .eq("id", del.dataset.galleryDelete)
        .single();

      if (readError) {
        alert("Data foto gagal dibaca: " + readError.message);
        return;
      }

      const { error } = await sb.from("gallery")
        .delete()
        .eq("id", del.dataset.galleryDelete);

      if (error) {
        alert("Gagal menghapus foto: " + error.message);
        return;
      }

      const path = galleryStoragePath(data.image_url);
      if (path) {
        await sb.storage.from("gallery-images").remove([path]);
      }

      $("galleryMessage").textContent = "Foto berhasil dihapus.";
      await loadGallery();
    }
  });


  // =====================================
  // KELOLA POTENSI DESA
  // Foto memakai penyimpanan galeri yang sudah tersedia.
  // =====================================
  let editingPotentialId = null;
  let editingPotentialOldUrl = "";

  async function loadPotentials() {
    const box = $("adminPotentials");
    if (!box) return;
    const { data, error } = await sb.from("potentials")
      .select("*").order("created_at", { ascending: false });
    if (error) {
      box.textContent = "Potensi gagal dimuat: " + error.message;
      return;
    }
    box.innerHTML = (data || []).length ? data.map(item => `
      <article class="admin-news-item">
        ${item.image_url ? `<img src="${esc(item.image_url)}" alt="${esc(item.title)}" style="width:100%;max-width:260px;height:160px;object-fit:cover;border-radius:10px">` : ""}
        <b>${esc(item.title)}</b>
        <p>${esc(item.description || "")}</p>
        <div class="row-actions">
          <button class="btn small outline" data-potential-edit="${item.id}">Edit</button>
          <button class="btn small danger" data-potential-delete="${item.id}">Hapus</button>
        </div>
      </article>`).join("") : '<p class="hint">Belum ada potensi desa.</p>';
  }

  function potentialStoragePath(url) {
    const marker = "/storage/v1/object/public/gallery-images/";
    const pos = String(url || "").indexOf(marker);
    return pos < 0 ? null : decodeURIComponent(String(url).slice(pos + marker.length));
  }

  $("addPotential").onclick = async () => {
    const button = $("addPotential");
    const title = $("potentialTitle").value.trim();
    const description = $("potentialDescription").value.trim();
    const file = $("potentialImage").files[0];
    if (!title) {
      $("potentialMessage").textContent = "Nama potensi wajib diisi.";
      return;
    }
    if (!editingPotentialId && !file) {
      $("potentialMessage").textContent = "Silakan pilih foto potensi.";
      return;
    }
    if (file && (file.size > 5 * 1024 * 1024 ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
      $("potentialMessage").textContent = "Gunakan foto JPG, PNG, atau WebP maksimal 5 MB.";
      return;
    }
    button.disabled = true;
    $("potentialMessage").textContent = "Menyimpan potensi...";
    let newPath = "";
    let newUrl = "";
    try {
      if (file) {
        const ext = file.name.split(".").pop().toLowerCase();
        newPath = "potensi-" + crypto.randomUUID() + "." + ext;
        const upload = await sb.storage.from("gallery-images").upload(newPath, file);
        if (upload.error) throw upload.error;
        newUrl = sb.storage.from("gallery-images").getPublicUrl(newPath).data.publicUrl;
      }
      let result;
      if (editingPotentialId) {
        const values = { title, description };
        if (newUrl) values.image_url = newUrl;
        result = await sb.from("potentials").update(values).eq("id", editingPotentialId);
      } else {
        result = await sb.from("potentials").insert({ title, description, image_url: newUrl || null });
      }
      if (result.error) throw result.error;
      if (newUrl && editingPotentialOldUrl) {
        const oldPath = potentialStoragePath(editingPotentialOldUrl);
        if (oldPath) await sb.storage.from("gallery-images").remove([oldPath]);
      }
      $("potentialMessage").textContent = editingPotentialId ? "Perubahan potensi berhasil disimpan." : "Potensi berhasil ditambahkan.";
      editingPotentialId = null;
      editingPotentialOldUrl = "";
      $("potentialTitle").value = "";
      $("potentialDescription").value = "";
      $("potentialImage").value = "";
      button.textContent = "Tambah Potensi";
      await loadPotentials();
    } catch (e) {
      if (newPath) await sb.storage.from("gallery-images").remove([newPath]);
      $("potentialMessage").textContent = "Gagal menyimpan potensi: " + (e.message || "Periksa Supabase.");
    } finally {
      button.disabled = false;
    }
  };

  $("adminPotentials").addEventListener("click", async e => {
    const edit = e.target.closest("[data-potential-edit]");
    const del = e.target.closest("[data-potential-delete]");
    if (edit) {
      const { data, error } = await sb.from("potentials").select("*")
        .eq("id", edit.dataset.potentialEdit).single();
      if (error || !data) {
        $("potentialMessage").textContent = "Data potensi gagal dibuka.";
        return;
      }
      editingPotentialId = data.id;
      editingPotentialOldUrl = data.image_url || "";
      $("potentialTitle").value = data.title || "";
      $("potentialDescription").value = data.description || "";
      $("potentialImage").value = "";
      $("addPotential").textContent = "Simpan Perubahan";
      $("potentialMessage").textContent = "Ubah nama atau deskripsi. Pilih foto baru jika ingin mengganti foto.";
      $("potentialTitle").scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (del) {
      if (!confirm("Hapus potensi desa ini?")) return;
      const { data, error: readError } = await sb.from("potentials")
        .select("image_url").eq("id", del.dataset.potentialDelete).single();
      if (readError) {
        $("potentialMessage").textContent = "Data gagal dibaca: " + readError.message;
        return;
      }
      const { error } = await sb.from("potentials").delete().eq("id", del.dataset.potentialDelete);
      if (error) {
        $("potentialMessage").textContent = "Gagal menghapus: " + error.message;
        return;
      }
      const oldPath = potentialStoragePath(data.image_url);
      if (oldPath) await sb.storage.from("gallery-images").remove([oldPath]);
      $("potentialMessage").textContent = "Potensi berhasil dihapus.";
      await loadPotentials();
    }
  });

  // =====================================
  // LOGIN DAN LOGOUT ADMIN
  // =====================================
let editingNewsId = null;
  $("loginBtn").onclick = async () => {
    const { error } = await sb.auth.signInWithPassword({
      email: $("email").value,
      password: $("password").value
    });

    if (error) {
      status("Login gagal. Periksa email dan kata sandi.");
      return;
    }
status("");
await refresh();
    };
  
      $("addNews").onclick = async () => {
    const title = $("newsTitle").value.trim();
    const body = $("newsText").value.trim();
    const mainFile = $("newsImage").files[0];
    const extraFiles = Array.from($("newsExtraImages").files);
    const videoFiles = Array.from($("newsVideos").files);

    if (!title || !body) {
      $("saveMessage").textContent =
        "Judul dan isi berita wajib diisi.";
      return;
    }

    const imageTypes = ["image/jpeg", "image/png", "image/webp"];
    const videoTypes = ["video/mp4", "video/webm", "video/quicktime"];

    if (mainFile &&
        (mainFile.size > 5 * 1024 * 1024 ||
         !imageTypes.includes(mainFile.type))) {
      $("saveMessage").textContent =
        "Foto utama harus JPG, PNG, atau WebP maksimal 5 MB.";
      return;
    }

    if (extraFiles.some(f =>
        f.size > 5 * 1024 * 1024 || !imageTypes.includes(f.type))) {
      $("saveMessage").textContent =
        "Foto tambahan harus JPG, PNG, atau WebP maksimal 5 MB per foto.";
      return;
    }

    if (videoFiles.some(f =>
        f.size > 50 * 1024 * 1024 || !videoTypes.includes(f.type))) {
      $("saveMessage").textContent =
        "Video harus MP4, WebM, atau MOV maksimal 50 MB per video.";
      return;
    }

    const button = $("addNews");
    button.disabled = true;
    $("saveMessage").textContent = "Menyimpan berita dan media...";

    try {
      if (editingNewsId) {
  const { error } = await sb
    .from("news")
    .update({ title, body })
    .eq("id", editingNewsId);

  if (error) throw error;

  editingNewsId = null;
  $("newsTitle").value = "";
  $("newsText").value = "";
  $("newsImage").value = "";
  $("newsExtraImages").value = "";
  $("newsVideos").value = "";
  button.textContent = "Terbitkan Berita";
  $("saveMessage").textContent =
    "Judul dan isi berita berhasil diperbarui. Foto dan video tetap dipertahankan.";
  await loadNews();
  return;
}
      let image_url = null;

      if (mainFile) {
        const ext = mainFile.name.split(".").pop().toLowerCase();
        const path = `${crypto.randomUUID()}.${ext}`;

        const up = await sb.storage
          .from("news-images")
          .upload(path, mainFile);

        if (up.error) throw up.error;

        image_url = sb.storage
          .from("news-images")
          .getPublicUrl(path).data.publicUrl;
      }

      const { data: news, error: newsError } = await sb
        .from("news")
        .insert({
          title,
          body,
          image_url,
          published: true
        })
        .select("id")
        .single();

      if (newsError) throw newsError;

      const mediaRows = [];

      for (const file of extraFiles) {
        const ext = file.name.split(".").pop().toLowerCase();
        const path = `${crypto.randomUUID()}.${ext}`;

        const up = await sb.storage
          .from("news-media")
          .upload(path, file);

        if (up.error) throw up.error;

        const url = sb.storage
          .from("news-media")
          .getPublicUrl(path).data.publicUrl;

        mediaRows.push({
          news_id: news.id,
          media_type: "image",
          media_url: url,
          caption: file.name
        });
      }

      for (const file of videoFiles) {
        const ext = file.name.split(".").pop().toLowerCase();
        const path = `${crypto.randomUUID()}.${ext}`;

        const up = await sb.storage
          .from("news-media")
          .upload(path, file);

        if (up.error) throw up.error;

        const url = sb.storage
          .from("news-media")
          .getPublicUrl(path).data.publicUrl;

        mediaRows.push({
          news_id: news.id,
          media_type: "video",
          media_url: url,
          caption: file.name
        });
      }

      if (mediaRows.length) {
        const { error: mediaError } = await sb
          .from("news_media")
          .insert(mediaRows);

        if (mediaError) throw mediaError;
      }

      $("newsTitle").value = "";
      $("newsText").value = "";
      $("newsImage").value = "";
      $("newsExtraImages").value = "";
      $("newsVideos").value = "";

      $("saveMessage").textContent =
        "Berita, foto, dan video berhasil disimpan.";

      await loadNews();

    } catch (e) {
      $("saveMessage").textContent =
        "Gagal menyimpan: " + (e.message || "Periksa Supabase.");
    } finally {
      button.disabled = false;
    }
  };
  $("adminNews").addEventListener("click", async e => {
    const edit = e.target.closest("[data-edit]");

if (edit) {
  const { data, error } = await sb
    .from("news")
    .select("id,title,body")
    .eq("id", edit.dataset.edit)
    .single();

  if (error || !data) {
    $("saveMessage").textContent = "Berita gagal dibuka untuk diedit.";
    return;
  }

  editingNewsId = data.id;
  $("newsTitle").value = data.title || "";
  $("newsText").value = data.body || "";
  $("newsImage").value = "";
  $("newsExtraImages").value = "";
  $("newsVideos").value = "";
  $("addNews").textContent = "Simpan Perubahan";
  $("saveMessage").textContent =
    "Silakan ubah judul atau isi berita. Foto dan video lama tetap tersimpan.";
  $("newsTitle").scrollIntoView({ behavior: "smooth", block: "center" });
  return;
}
    const t = e.target.closest("[data-toggle]");
    const d = e.target.closest("[data-delete]");

    if (t) {
      const id = t.dataset.toggle;
      const published = t.dataset.state !== "true";

      const { error } = await sb
        .from("news")
        .update({ published })
        .eq("id", id);

      if (error) alert("Gagal mengubah status berita.");
      await loadNews();
    }

    if (d) {
      if (!confirm("Hapus berita ini?")) return;

      const { error } = await sb
        .from("news")
        .delete()
        .eq("id", d.dataset.delete);

      if (error) alert("Gagal menghapus berita.");
      await loadNews();
    }
  });


  // =====================================
  // KELOLA PROFIL DESA
  // =====================================
  async function loadProfile() {
    const message = $("profileMessage");
    const { data, error } = await sb.from("profile").select("*").eq("id", 1).maybeSingle();
    if (error) {
      message.textContent = "Gagal memuat profil: " + error.message;
      return;
    }
    if (data) {
      $("profileHistory").value = data.history || "";
      $("profileVision").value = data.vision || "";
      $("profileMission").value = data.mission || "";
      $("profileAddress").value = data.address || "";
    }
  }

  $("saveProfile").onclick = async () => {
    const button = $("saveProfile");
    const message = $("profileMessage");
    button.disabled = true;
    message.textContent = "Menyimpan profil...";
    try {
      const { error } = await sb.from("profile").upsert({
        id: 1,
        history: $("profileHistory").value.trim(),
        vision: $("profileVision").value.trim(),
        mission: $("profileMission").value.trim(),
        address: $("profileAddress").value.trim(),
        updated_at: new Date().toISOString()
      }, { onConflict: "id" });
      if (error) throw error;
      message.textContent = "Profil desa berhasil disimpan.";
    } catch (e) {
      message.textContent = "Gagal menyimpan profil: " + (e.message || "Periksa izin tabel profile di Supabase.");
    } finally {
      button.disabled = false;
    }
  };

  const defaultVillage = {
    total_population:3105,male_population:1505,female_population:1600,households:890,
    area_ha:320,elevation_m:830,rw_count:6,rt_count:24,
    occupations:[{name:"Buruh tani",count:340},{name:"Petani dan pekebun",count:52},{name:"Pedagang",count:66},{name:"PNS dan perangkat desa",count:31},{name:"Guru dan tenaga kesehatan",count:14},{name:"Wiraswasta/pengusaha",count:14},{name:"Peternak",count:76},{name:"Pekerja migran",count:18},{name:"Tukang bangunan",count:22}]
  };
  async function loadVillageData(){
    const box=$("villageForm"); if(!box)return;
    const {data,error}=await sb.from("village_data").select("*").eq("id",1).maybeSingle();
    if(error){box.textContent="Gagal memuat data: "+error.message;return;}
    const v=data||defaultVillage;
    const fields=[["total_population","Total penduduk"],["male_population","Penduduk laki-laki"],["female_population","Penduduk perempuan"],["households","Kepala keluarga (KK)"],["area_ha","Luas wilayah (hektare)"],["elevation_m","Ketinggian (mdpl)"],["rw_count","Jumlah RW"],["rt_count","Jumlah RT"]];
    const jobs=v.occupations||defaultVillage.occupations;
    box.innerHTML=fields.map(([k,label])=>'<label>'+label+'</label><input type="number" min="0" id="v_'+k+'" value="'+Number(v[k]||0)+'">').join("")+'<h3>Mata Pencaharian</h3>'+jobs.map((j,i)=>'<label>'+esc(j.name)+'</label><input type="number" min="0" id="v_job_'+i+'" value="'+Number(j.count||0)+'">').join("");
    box.dataset.jobs=JSON.stringify(jobs);
  }
  $("saveVillage").onclick=async()=>{
    const box=$("villageForm"),msg=$("villageMessage"),btn=$("saveVillage");
    const keys=["total_population","male_population","female_population","households","area_ha","elevation_m","rw_count","rt_count"];
    const values={id:1};
    for(const k of keys){const n=Number($("v_"+k).value);if(!Number.isFinite(n)||n<0){msg.textContent="Masukkan angka nol atau lebih.";return;}values[k]=n;}
    values.occupations=JSON.parse(box.dataset.jobs||"[]").map((j,i)=>({...j,count:Number($("v_job_"+i).value)}));
    if(values.occupations.some(j=>!Number.isFinite(j.count)||j.count<0)){msg.textContent="Jumlah pekerjaan harus angka nol atau lebih.";return;}
    btn.disabled=true;msg.textContent="Menyimpan data...";
    const {error}=await sb.from("village_data").upsert(values,{onConflict:"id"});
    msg.textContent=error?"Gagal menyimpan: "+error.message:"Data wilayah berhasil disimpan.";
    btn.disabled=false;
  };

  // =====================================
  // KELOLA APBDES
  // =====================================

  $("saveApbdes").onclick = async () => {
    const tombol = $("saveApbdes");
    const tampilNominal = $("apbdesShowNominal").checked;

    tombol.disabled = true;
    $("apbdesMessage").textContent = "Menyimpan data APBDes...";

    try {
      for (let i = 0; i < bidangApbdes.length; i++) {
        const anggaran = Number($("apbAnggaran" + i).value);
        const realisasi = Number($("apbRealisasi" + i).value);

        if (!Number.isFinite(anggaran) || !Number.isFinite(realisasi) ||
            anggaran < 0 || realisasi < 0) {
          throw Error("Anggaran dan realisasi harus berupa angka nol atau lebih.");
        }

        const { error } = await sb
          .from("apbdes")
          .update({
            anggaran,
            realisasi,
            tampil_nominal: tampilNominal,
            updated_at: new Date().toISOString()
          })
          .eq("bidang", bidangApbdes[i]);

        if (error) throw error;
      }

      $("apbdesMessage").textContent =
        "Data APBDes berhasil disimpan.";

      await loadApbdes();

    } catch (e) {
      $("apbdesMessage").textContent =
        "Gagal menyimpan APBDes: " +
        (e.message || "Periksa pengaturan Supabase.");
    } finally {
      tombol.disabled = false;
    }
  };

  // =====================================
  // KELOLA TAMPILAN WEBSITE
  // =====================================

  async function loadAppearance() {
    const { data, error } = await sb
      .from("appearance_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      $("appearanceMessage").textContent =
        "Gagal memuat: " + error.message;
      return;
    }

    if (data) {
      $("heroTitle").value = data.hero_title || "";
      $("heroDescription").value = data.hero_description || "";
      $("siteColor").value = data.site_color || "#176b42";
    }
  }

  $("saveAppearance").onclick = async () => {
    const button = $("saveAppearance");
    const message = $("appearanceMessage");

    button.disabled = true;
    message.textContent = "Menyimpan tampilan...";

    try {
      let heroImageUrl = "";
      const file = $("heroImage").files[0];

      if (file) {
        if (file.size > 5 * 1024 * 1024) {
          throw Error("Ukuran foto maksimal 5 MB.");
        }

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          throw Error("Gunakan foto JPG, PNG, atau WebP.");
        }

        const ext = file.name.split(".").pop().toLowerCase();
        const path = crypto.randomUUID() + "." + ext;

        const upload = await sb.storage
          .from("appearance-images")
          .upload(path, file);

        if (upload.error) throw upload.error;

        heroImageUrl = sb.storage
          .from("appearance-images")
          .getPublicUrl(path).data.publicUrl;
      }

      const { data: oldData } = await sb
        .from("appearance_settings")
        .select("hero_image_url")
        .eq("id", 1)
        .maybeSingle();

      const { error } = await sb
        .from("appearance_settings")
        .upsert({
          id: 1,
          hero_title: $("heroTitle").value.trim(),
          hero_description: $("heroDescription").value.trim(),
          hero_image_url: heroImageUrl || oldData?.hero_image_url || "",
          site_color: $("siteColor").value,
          updated_at: new Date().toISOString()
        }, { onConflict: "id" });

      if (error) throw error;

      message.textContent = "Tampilan website berhasil disimpan.";
      $("heroImage").value = "";

    } catch (e) {
      message.textContent = "Gagal menyimpan: " + e.message;
    } finally {
      button.disabled = false;
    }
  };

  loadAppearance();
  sb.auth.onAuthStateChange(() => refresh());
  refresh();
});

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}
