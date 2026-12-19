
document.addEventListener("DOMContentLoaded", () => {
  const cfg = window.SITE_CONFIG || {};
  const ready =
    cfg.supabaseUrl &&
    cfg.supabaseAnonKey &&
    !cfg.supabaseUrl.startsWith("ISI_") &&
    !cfg.supabaseAnonKey.startsWith("ISI_");

  const $ = id => document.getElementById(id);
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

  $("logoutBtn").onclick = async () => {
    await sb.auth.signOut();
    await refresh();
  };

  $("addNews").onclick = async () => {
    const title = $("newsTitle").value.trim();
    const body = $("newsText").value.trim();
    const file = $("newsImage").files[0];

    if (!title || !body) {
      $("saveMessage").textContent =
        "Judul dan isi berita wajib diisi.";
      return;
    }

    $("addNews").disabled = true;
    $("saveMessage").textContent = "Menyimpan berita...";

    try {
      let image_url = null;

      if (file) {
        if (file.size > 5 * 1024 * 1024) {
          throw Error("Ukuran foto maksimal 5 MB.");
        }

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          throw Error("Gunakan foto JPG, PNG, atau WebP.");
        }

        const ext = file.name.split(".").pop().toLowerCase();
        const path = `${crypto.randomUUID()}.${ext}`;

        const up = await sb.storage
          .from("news-images")
          .upload(path, file, { upsert: false });

        if (up.error) throw up.error;

        image_url = sb.storage
          .from("news-images")
          .getPublicUrl(path).data.publicUrl;
      }

      const { error } = await sb.from("news").insert({
        title,
        body,
        image_url,
        published: true
      });

      if (error) throw error;

      $("newsTitle").value = "";
      $("newsText").value = "";
      $("newsImage").value = "";
      $("saveMessage").textContent = "Berita berhasil diterbitkan.";

      await loadNews();
    } catch (e) {
      $("saveMessage").textContent =
        "Tidak berhasil menyimpan: " + (e.message || "Periksa koneksi dan pengaturan.");
    } finally {
      $("addNews").disabled = false;
    }
  };

  $("adminNews").addEventListener("click", async e => {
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
        "Gagal menyimpan APBDes: " + (e.message || "Periksa pengaturan Supabase.");
    } finally {
      tombol.disabled = false;
    }
  };

    async function loadAppearance() {
    const { data, error } = await sb
      .from("appearance_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      $("appearanceMessage").textContent = "Gagal memuat: " + error.message;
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

  await loadAppearance();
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
