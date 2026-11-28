# Owner Library — TEGAR

Panduan singkat pemeliharaan. Semua lokasi relatif terhadap root proyek. Status online/otomasi sudah berhasil diuji menurut konfirmasi pemilik; lokasi di bawah diperiksa dari sumber lokal.

**Sebelum mengedit:** buka GitHub Desktop → **Fetch origin → Pull origin** jika tersedia. Bot ekonomi dapat membuat commit saat komputer lokal belum diperbarui. Selesaikan perubahan lokal yang belum disimpan/di-commit sebelum Pull; jangan menimpa perubahan bot.

## Identitas dan struktur

**Name:** Judul tab homepage  
**Description:** Judul persis `Tegar | Personal Portfolio`; terpisah dari branding navbar.
**Location:** `src/data/site.ts` → `siteIdentity.homeTitle`; dipakai `src/pages/index.astro`.

**Name:** Metadata dan SEO  
**Description:** Deskripsi homepage dan meta tiap halaman. Judul detail tetap memakai nama proyek; OG/canonical belum dikonfigurasi khusus.  
**Location:** `src/data/profile.ts` → `heroProfile.description`; `src/layouts/BaseLayout.astro` → `title`, `description`, `noindex`; `src/layouts/WorkOverviewLayout.astro` → judul detail.

**Name:** Favicon / logo pribadi  
**Description:** Logo pribadi hitam-emas dengan alpha transparan, tanpa kotak latar; sumber asli tidak ditimpa.
**Location:** Sumber `file-saya/personal-logo.png`; ikon browser aktif `public/favicon.ico` (16/32/48 px, transparan), PNG master `public/favicon-transparent.png`; deklarasi di `src/layouts/BaseLayout.astro`. Ikon Astro lama tetap tersimpan tetapi tidak dipakai.

**Name:** Navbar  
**Description:** Logo transparan 30 px di kiri `TEGAR`: hitam-emas untuk Light Mode, ivory-emas untuk Dark Mode; tanpa titik, kotak, border, shadow, atau glow. Tambahkan menu hanya jika section tujuannya ada.
**Location:** `src/data/site.ts` → `siteIdentity.brand`, `navigationItems`, `sectionIds`; `src/components/layout/Header.astro`; perilaku scroll `src/lib/section-navigation.ts`.

**Name:** Logo PNG transparan  
**Description:** Turunan logo asli dengan latar putih dihapus dan ruang kosong dirapikan; warna/desain asli dipertahankan. Dua varian navbar berdimensi/alpha sama; varian gelap hanya mengganti goresan hitam menjadi ivory. CSS mengikuti `data-theme` tanpa mengganti file melalui JavaScript.  
**Location:** `public/images/branding/personal-logo.png` (256 × 248); sumber asli `file-saya/personal-logo.png`; pemakaian navbar `src/components/layout/Header.astro` → `.brand-logo`.

**Name:** Urutan section dan route  
**Description:** Susunan homepage serta halaman detail yang benar-benar tersedia.  
**Location:** `src/pages/index.astro`; `src/pages/projects/[slug].astro`, `src/pages/projects/other.astro`, `src/pages/research/firm-value-esg.astro`; URL konten di `src/data/projects.ts`.

## Hero dan Economic Snapshot

**Name:** Hero introduction / headline  
**Description:** Sapaan, nama, pergantian peran, dan paragraf pembuka.  
**Location:** `src/data/profile.ts` → `heroProfile`; tampilan `src/components/sections/Hero.astro`.

**Name:** IHSG / IDX Composite  
**Description:** Widget TradingView; tidak menyimpan angka harga lokal.  
**Location:** `src/data/market.ts` → `ihsgMarket.symbol`, `sourceUrl`, `widgetScriptUrl`; `src/components/ui/IhsgChart.astro`; `src/lib/ihsg-chart.ts`.

**Name:** BI-Rate — otomatis  
**Description:** Mengambil dua keputusan kebijakan BI terakhir; tidak perlu mengedit angka rutin.  
**Location:** `src/data/economy/config.json` → `indicators["bi-rate"].mode`; hasil di `src/data/economy/snapshot.json` → `indicators[]`, `id: "bi-rate"`.

**Name:** USD/IDR JISDOR — otomatis  
**Description:** Kurs resmi BI dibanding observasi publikasi sebelumnya; hari libur tidak dibuatkan data pengganti.  
**Location:** `src/data/economy/config.json` → `indicators.jisdor.mode`; `src/data/economy/snapshot.json` → `indicators[]`, `id: "jisdor"`.

**Name:** Inflation YoY — manual  
**Description:** Setelah rilis BPS, isi YoY bulan terbaru dan YoY bulan sebelumnya, bukan MoM. Pertahankan `mode: "manual"`.  
**Location:** `src/data/economy/config.json` → `indicators["inflation-yoy"].override`: `currentValue`, `previousValue`, `observationPeriod`, `comparisonPeriod`, `sourceUrl`, `checkedAt`.

**Name:** Menyimpan pembaruan inflasi  
**Description:** Kedua periode berbentuk `{ "kind": "month", "iso": "YYYY-MM" }`, berurutan satu bulan. Isi URL rilis/tabel BPS dan `checkedAt` tanggal verifikasi sebenarnya (`YYYY-MM-DD`).  
**Location:** Setelah mengisi override, jalankan `npm.cmd run economy:dry-run`, lalu `npm.cmd run economy:apply` untuk menyimpan hasil lokal; check/build sebelum commit/push. Rincian: [economic-data.md](economic-data.md#manual-entryoverride-procedure).

**Name:** Consumer Confidence Index / IKK — otomatis  
**Description:** Headline IKK dari seri ZIP/XLSX BI; bukan IKE atau IEK.  
**Location:** `src/data/economy/config.json` → `indicators["consumer-confidence"].mode`; hasil `snapshot.json` → `indicators[]`, `id: "consumer-confidence"`; parser `scripts/economy/ikk.mjs`.

**Name:** Empat kartu ekonomi / fallback  
**Description:** Angka, panah, sumber, dan tanggal observasi; pengambilan gagal mempertahankan pasangan data sah terakhir.  
**Location:** `src/components/sections/EconomicSnapshot.astro`, `src/components/ui/EconomicIndicatorCard.astro`; format/delta `src/lib/economy.ts`; data loader `src/data/economy/snapshot.ts`.

## Profil

**Name:** About Me dan empat foto  
**Description:** Dua paragraf profil serta urutan foto pada card fan.  
**Location:** `src/data/profile.ts` → `aboutProfile.headline`, `paragraphs`, `portrait.images[]`; tampilan `src/components/sections/About.astro` dan `src/components/ui/EditorialPortrait.astro`.

**Name:** Education  
**Description:** Kampus, gelar, konsentrasi, periode, GPA, foto, dan tiga highlight.  
**Location:** `src/data/education.ts` → `education.university`, `degree`, `concentration`, `details`, `photo`, `highlights`; `src/components/sections/Education.astro`.

**Name:** Experience & Involvement  
**Description:** Peran profesional dan kegiatan organisasi. Jangan menambahkan galeri/foto pengalaman.  
**Location:** `src/data/experience.ts` → `experience.timelines[].entries[]` (`title`, `organization`/`affiliations`/`roles`, `period`); `src/components/sections/Experience.astro`.

## Proyek dan penelitian

**Name:** Garudafood case study  
**Description:** Data angka dan temuan harus tetap sesuai bukti; judul, cakupan, preview, dan tautan terpisah.  
**Location:** `src/data/case-studies.ts` → `financialEvidence.garudafood`, `financialCaseStudies.garudafood`; `src/data/projects.ts` → `selectedWork.projects[]`, `slug: "garudafood"`.

**Name:** Estika Tata Tiara case study  
**Description:** Analisis perusahaan dan temuan terverifikasi; jangan mengganti angka tanpa memeriksa sumber.  
**Location:** `src/data/case-studies.ts` → `financialEvidence.estika`, `financialCaseStudies["estika-tata-tiara"]`; `src/data/projects.ts` → `selectedWork.projects[]`, `slug: "estika-tata-tiara"`.

**Name:** Undergraduate Thesis  
**Description:** Metodologi, sampel, regresi, temuan, dan keterbatasan skripsi; bukan klaim publikasi jurnal.  
**Location:** `src/data/case-studies.ts` → `thesisEvidence`, `researchCaseStudy`; `src/data/projects.ts` → `selectedWork.research`; sumber bukti [financial-case-studies.md](financial-case-studies.md).

**Name:** Other Projects  
**Description:** Enam karya tambahan, publikasi, gambar, dan tautan pendukung.  
**Location:** `src/data/projects.ts` → `otherProjects.items[]` (`title`, `description`, `preview`, `gallery`, `supportingLinks` sesuai jenis item); `src/pages/projects/other.astro`.

**Name:** Video podcast  
**Description:** ID video dan gambar pendukung podcast; perilaku preview tidak perlu diedit saat mengganti konten.  
**Location:** `src/data/projects.ts` → item `id: "fintech-podcast"`, `videoId`; `src/components/ui/PodcastPreview.astro`; `src/lib/video-preview.ts`.

**Name:** Dashboard preview dan lightbox  
**Description:** Screenshot kartu/detail; perbesar gambar melalui lightbox bersama. Full-project URL yang belum tersedia tetap `null`.  
**Location:** `src/data/projects.ts` → `selectedWork.projects[].preview`, `detailPreview`, `fileUrl`; `src/components/ui/ProjectPreview.astro`, `src/components/ui/ImageLightbox.astro`; `src/lib/image-preview.ts`.

## Skills dan pengembangan profesional

**Name:** Skills  
**Description:** Daftar kemampuan serta urutan/nama empat tab.  
**Location:** `src/data/professional-development.ts` → `professionalDevelopment.skills`, `tabs`, `defaultTab`; `src/components/sections/ProfessionalDevelopment.astro`.

**Name:** Courses  
**Description:** Judul, penyelenggara, tahun, gambar, dan alt sertifikat kursus.  
**Location:** `src/data/professional-development.ts` → `professionalDevelopment.courses[]` (`title`, `provider`, `year`, `image`).

**Name:** Certifications  
**Description:** Catatan MAPPI/AFSI; bedakan pelatihan dari lisensi profesional.  
**Location:** `src/data/professional-development.ts` → `professionalDevelopment.certifications[]` (`issuer`, `year`, `recordType`, `description`, `image`).

**Name:** Awards / recognition  
**Description:** Tiga dokumen pengakuan; pertahankan penjelasan jenis dokumen dan redaksi data pribadi.  
**Location:** `src/data/professional-development.ts` → `professionalDevelopment.awards[]` (`title`, `issuer`, `year`, `description`, `image`).

## Kontak dan tombol

**Name:** Contact information  
**Description:** Heading, paragraf, serta label tombol di bagian kontak.  
**Location:** `src/data/contact.ts` → `contactCopy`; `src/components/sections/Contact.astro`.

**Name:** Email dan WhatsApp  
**Description:** Edit alamat email biasa dan nomor internasional berawalan `+`; URL tombol dibuat otomatis.  
**Location:** `src/data/contact.ts` → `contactDetails.email`, `contactDetails.whatsapp`; hasil `contactLinks`.

**Name:** LinkedIn dan GitHub  
**Description:** URL profil resmi untuk tombol sosial.  
**Location:** `src/data/contact.ts` → `contactDetails.linkedin`, `contactDetails.github`.

**Name:** CV button / document  
**Description:** Satu URL CV dipakai bersama oleh Hero dan Contact; pastikan izin akses dokumennya benar.  
**Location:** `src/data/contact.ts` → `contactDetails.cv`; dikonsumsi `contactLinks.cv` dan `src/data/profile.ts` → `heroActions`.

**Name:** Full Portfolio button  
**Description:** Tujuan Google Drive tombol portfolio; berbeda dari anchor Projects pada navbar.  
**Location:** `src/data/profile.ts` → `heroActions[]`, `id: "projects"`, field `href`; label `View Full Portfolio`.

## Media dan tampilan

**Name:** Foto dan gambar website  
**Description:** Gunakan salinan web yang dioptimalkan dan alt yang akurat; dokumen publik harus sudah disamarkan.  
**Location:** `public/images/`; foto Education `src/assets/images/education/education-photo.webp`; pemetaan pengganti [image-assets.md](image-assets.md).

**Name:** Dark/Light theme  
**Description:** Default gelap; preferensi disimpan dengan key `tegar-theme`.  
**Location:** `src/components/layout/ThemeToggle.astro`, `src/lib/theme.ts` → `themeStorageKey`, `initializeThemeToggle`; inisialisasi awal `src/layouts/BaseLayout.astro`.

**Name:** Footer  
**Description:** Tagline, nama, tahun copyright otomatis saat build, dan Back to Top.  
**Location:** `src/data/site.ts` → `siteIdentity.tagline`, `owner`; `src/components/layout/Footer.astro`.

**Name:** Sapphire, spacing, dan efek  
**Description:** Token warna/layout global; efek Hero/Contact tetap dekoratif, bukan data pasar.  
**Location:** `src/styles/global.css`; CSS komponen terkait; `src/lib/hero-interactions.ts`, `src/lib/contact-finale.ts` (termasuk `ratioTerms`), `src/lib/scroll-reveal.ts`.

## Operasi website

**Name:** Sitemap dan robots.txt  
**Description:** Belum ada generator sitemap, `public/robots.txt`, atau sitemap pada sumber saat ini. Jangan mencari konfigurasi yang belum dibuat.  
**Location:** Periksa `astro.config.mjs` dan `public/`; meta robots per halaman melalui prop `noindex` di `src/layouts/BaseLayout.astro`.

**Name:** GitHub Actions automation  
**Description:** BI-Rate/JISDOR/IKK diperiksa Senin–Jumat 17.37 WIB; commit hanya jika data berubah. Inflasi tetap manual.  
**Location:** `.github/workflows/update-economic-snapshot.yml`; `scripts/economy/automate-snapshot.mjs`, `scripts/economy/update-snapshot.mjs`; panduan [economic-data.md](economic-data.md).

**Name:** GitHub Desktop workflow  
**Description:** Fetch/Pull dahulu → edit → check/build → tinjau diff → commit/push hanya saat siap. Jangan commit berkas privat.  
**Location:** Aplikasi GitHub Desktop, repository `Tegaar/portofolio`, branch tracking lokal `main` (lihat `.git/config`); bukan pengaturan di halaman website.

**Name:** Vercel deployment  
**Description:** Push ke production branch memicu deployment melalui Git integration. Pemilik mengonfirmasi deployment/otomasi sudah diuji.  
**Location:** Dashboard Vercel proyek ini → Settings → Git dan Deployments; perintah build lokal `package.json` → `scripts.build`. Tidak ada konfigurasi `vercel.json` pada sumber.

**Name:** Domain  
**Description:** Domain produksi `tegar.info`; perubahan DNS bukan edit konten.  
**Location:** `astro.config.mjs` → `site`; pengikatan domain di Vercel Settings → Domains ([panduan resmi](https://vercel.com/docs/domains/working-with-domains/add-a-domain)); DNS di penyedia domain Anda.

**Name:** Verifikasi lokal  
**Description:** Jalankan check/build setelah edit; verifikasi terkait melalui script yang sudah tersedia.  
**Location:** Root proyek: `npm.cmd run check`, `npm.cmd run build`; script regresi `scripts/verify-*.mjs`; ekonomi `npm.cmd run economy:verify`.

**Name:** Berkas asli dan bukti privat  
**Description:** Simpan sumber asli tanpa menimpa; jangan menaruh XLSX/PDF privat langsung di public atau Git.  
**Location:** `file-saya/` (diabaikan `.gitignore`), termasuk `file-saya/financial-evidence/`; gunakan salinan web yang sudah ditinjau.
