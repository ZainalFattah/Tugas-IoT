# -*- coding: utf-8 -*-
"""
Generator Dokumen Spesifikasi Teknis Sistem UdaraKita 3D + Firebase Realtime Database.
Format rapi, siap cetak A4, TANPA warna biru di seluruh font maupun tautan.
"""
from pathlib import Path
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls

# Palet netral profesional — ZERO warna biru!
C_INK = RGBColor(0x1C, 0x1B, 0x19)       # Charcoal utama
C_SUB = RGBColor(0x4F, 0x4E, 0x4A)       # Abu sedang
C_MUTED = RGBColor(0x73, 0x71, 0x6B)     # Abu halus untuk caption/footer
C_ACCENT = RGBColor(0x18, 0x5A, 0x47)    # Deep forest calm (non-blue)
C_WHITE = RGBColor(0xFF, 0xFF, 0xFF)

HEX_HDR = "1F3A33"      # Header tabel: deep forest charcoal
HEX_ZEBRA = "F5F4F0"    # Baris tabel selang-seling warm neutral
HEX_CALLOUT = "F3F2EE"  # Latar kotak catatan
HEX_BORDER = "D5D2C9"   # Garis tabel halus
HEX_ACCENT = "185A47"   # Aksen garis tipis


def set_cell_shading(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)


def set_cell_margins(cell, top=90, bottom=90, left=130, right=130):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for side, val in (("top", top), ("bottom", bottom), ("left", left), ("right", right)):
        node = OxmlElement(f"w:{side}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def set_table_borders(table, color=HEX_BORDER):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'  <w:top w:val="single" w:sz="6" w:space="0" w:color="{HEX_HDR}"/>'
        f'  <w:bottom w:val="single" w:sz="6" w:space="0" w:color="{HEX_HDR}"/>'
        f'  <w:insideH w:val="single" w:sz="4" w:space="0" w:color="{color}"/>'
        f'  <w:left w:val="none"/>'
        f'  <w:right w:val="none"/>'
        f'  <w:insideV w:val="single" w:sz="4" w:space="0" w:color="{color}"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)


def prevent_row_split(row):
    trPr = row._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:cantSplit"))


def repeat_header_row(row):
    trPr = row._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:tblHeader"))


def add_bottom_border(paragraph, color=HEX_BORDER, sz="8"):
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = parse_xml(
        f'<w:pBdr {nsdecls("w")}>'
        f'  <w:bottom w:val="single" w:sz="{sz}" w:space="6" w:color="{color}"/>'
        f'</w:pBdr>'
    )
    pPr.append(pBdr)


def add_page_number(run):
    fldChar1 = parse_xml(r'<w:fldChar %s w:fldCharType="begin"/>' % nsdecls("w"))
    instrText = parse_xml(r'<w:instrText %s xml:space="preserve"> PAGE </w:instrText>' % nsdecls("w"))
    fldChar2 = parse_xml(r'<w:fldChar %s w:fldCharType="separate"/>' % nsdecls("w"))
    fldChar3 = parse_xml(r'<w:fldChar %s w:fldCharType="end"/>' % nsdecls("w"))
    run._r.append(fldChar1)
    run._r.append(instrText)
    run._r.append(fldChar2)
    run._r.append(fldChar3)


def add_h1(doc, num, title):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(16)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.15
    p.paragraph_format.keep_with_next = True
    r_num = p.add_run(f"{num}  ")
    r_num.font.name = "Calibri"
    r_num.font.size = Pt(13.5)
    r_num.font.bold = True
    r_num.font.color.rgb = C_ACCENT
    r_txt = p.add_run(title)
    r_txt.font.name = "Calibri"
    r_txt.font.size = Pt(13.5)
    r_txt.font.bold = True
    r_txt.font.color.rgb = C_INK
    add_bottom_border(p, HEX_BORDER, "6")
    return p


def add_h2(doc, title):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.15
    p.paragraph_format.keep_with_next = True
    r = p.add_run(title)
    r.font.name = "Calibri"
    r.font.size = Pt(11)
    r.font.bold = True
    r.font.color.rgb = C_ACCENT
    return p


def add_body(doc, text, space_after=6):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.22
    r = p.add_run(text)
    r.font.name = "Calibri"
    r.font.size = Pt(10)
    r.font.color.rgb = C_INK
    return p


def add_bullet(doc, lead, body_text):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after = Pt(3.5)
    p.paragraph_format.line_spacing = 1.2
    r1 = p.add_run(lead)
    r1.font.name = "Calibri"
    r1.font.size = Pt(10)
    r1.font.bold = True
    r1.font.color.rgb = C_INK
    r2 = p.add_run(body_text)
    r2.font.name = "Calibri"
    r2.font.size = Pt(10)
    r2.font.color.rgb = C_INK
    return p


def add_callout(doc, title, text):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    cell = tbl.cell(0, 0)
    cell.width = Cm(16.6)
    set_cell_shading(cell, HEX_CALLOUT)
    set_cell_margins(cell, top=110, bottom=110, left=160, right=140)
    tcPr = cell._tc.get_or_add_tcPr()
    tcPr.append(parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        f'  <w:left w:val="single" w:sz="18" w:space="0" w:color="{HEX_ACCENT}"/>'
        f'  <w:top w:val="single" w:sz="4" w:space="0" w:color="{HEX_BORDER}"/>'
        f'  <w:right w:val="single" w:sz="4" w:space="0" w:color="{HEX_BORDER}"/>'
        f'  <w:bottom w:val="single" w:sz="4" w:space="0" w:color="{HEX_BORDER}"/>'
        f'</w:tcBorders>'
    ))
    prevent_row_split(tbl.rows[0])
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.2
    rt = p.add_run(title + "\n")
    rt.font.name = "Calibri"
    rt.font.size = Pt(10)
    rt.font.bold = True
    rt.font.color.rgb = C_ACCENT
    rb = p.add_run(text)
    rb.font.name = "Calibri"
    rb.font.size = Pt(9.5)
    rb.font.color.rgb = C_INK

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(4)


def add_code_block(doc, code_text):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    cell = tbl.cell(0, 0)
    cell.width = Cm(16.6)
    set_cell_shading(cell, "F5F4F0")
    set_cell_margins(cell, top=100, bottom=100, left=140, right=140)
    tcPr = cell._tc.get_or_add_tcPr()
    tcPr.append(parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        f'  <w:left w:val="single" w:sz="6" w:space="0" w:color="{HEX_BORDER}"/>'
        f'  <w:top w:val="single" w:sz="6" w:space="0" w:color="{HEX_BORDER}"/>'
        f'  <w:right w:val="single" w:sz="6" w:space="0" w:color="{HEX_BORDER}"/>'
        f'  <w:bottom w:val="single" w:sz="6" w:space="0" w:color="{HEX_BORDER}"/>'
        f'</w:tcBorders>'
    ))
    prevent_row_split(tbl.rows[0])
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = 1.12
    r = p.add_run(code_text)
    r.font.name = "Consolas"
    r.font.size = Pt(8.8)
    r.font.color.rgb = C_INK

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(4)


def add_styled_table(doc, headers, rows, col_widths_cm, alignments=None):
    tbl = doc.add_table(rows=1 + len(rows), cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    set_table_borders(tbl)

    # Header row
    hdr_row = tbl.rows[0]
    repeat_header_row(hdr_row)
    prevent_row_split(hdr_row)
    for idx, text in enumerate(headers):
        cell = hdr_row.cells[idx]
        cell.width = Cm(col_widths_cm[idx])
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        set_cell_shading(cell, HEX_HDR)
        set_cell_margins(cell, top=100, bottom=100, left=110, right=110)
        p = cell.paragraphs[0]
        p.alignment = alignments[idx] if alignments else WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.15
        r = p.add_run(text)
        r.font.name = "Calibri"
        r.font.size = Pt(9.5)
        r.font.bold = True
        r.font.color.rgb = C_WHITE

    # Data rows
    for r_idx, row_vals in enumerate(rows):
        row = tbl.rows[r_idx + 1]
        prevent_row_split(row)
        bg = HEX_ZEBRA if r_idx % 2 == 1 else "FFFFFF"
        for c_idx, val in enumerate(row_vals):
            cell = row.cells[c_idx]
            cell.width = Cm(col_widths_cm[c_idx])
            cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
            set_cell_shading(cell, bg)
            set_cell_margins(cell, top=80, bottom=80, left=110, right=110)
            p = cell.paragraphs[0]
            p.alignment = alignments[c_idx] if alignments else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.18
            r = p.add_run(val)
            r.font.name = "Calibri"
            r.font.size = Pt(9.2)
            r.font.bold = (c_idx == 0)
            r.font.color.rgb = C_INK

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(4)
    return tbl


def build_doc(out_paths):
    doc = Document()

    # Konfigurasi halaman A4 & margin presisi (lebar isi = 21.0 - 4.4 = 16.6 cm)
    for sec in doc.sections:
        sec.page_width = Cm(21.0)
        sec.page_height = Cm(29.7)
        sec.top_margin = Cm(2.0)
        sec.bottom_margin = Cm(2.0)
        sec.left_margin = Cm(2.2)
        sec.right_margin = Cm(2.2)
        sec.different_first_page_header_footer = True

        # Header halaman 2+
        hp = sec.header.paragraphs[0]
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        hr = hp.add_run("Spesifikasi Teknis Sistem UdaraKita 3D  |  Firebase Realtime Database & Dashboard Web")
        hr.font.name = "Calibri"
        hr.font.size = Pt(8.5)
        hr.font.color.rgb = C_MUTED

        # Footer halaman 2+
        fp = sec.footer.paragraphs[0]
        fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        fr1 = fp.add_run("Kelompok 7 — Proyek IoT UdaraKita   |   Halaman ")
        fr1.font.name = "Calibri"
        fr1.font.size = Pt(8.5)
        fr1.font.color.rgb = C_MUTED
        fr2 = fp.add_run()
        fr2.font.name = "Calibri"
        fr2.font.size = Pt(8.5)
        fr2.font.color.rgb = C_MUTED
        add_page_number(fr2)

    # Normal style baseline (tanpa biru sama sekali)
    normal_style = doc.styles["Normal"]
    normal_style.font.name = "Calibri"
    normal_style.font.size = Pt(10)
    normal_style.font.color.rgb = C_INK

    # ================= BLOK JUDUL =================
    p_tag = doc.add_paragraph()
    p_tag.paragraph_format.space_before = Pt(0)
    p_tag.paragraph_format.space_after = Pt(4)
    r_tag = p_tag.add_run("DOKUMEN SPESIFIKASI TEKNIS  ·  RENCANA 2 (WEB DASHBOARD 3D + FIREBASE)")
    r_tag.font.name = "Calibri"
    r_tag.font.size = Pt(9)
    r_tag.font.bold = True
    r_tag.font.color.rgb = C_ACCENT

    p_title = doc.add_paragraph()
    p_title.paragraph_format.space_before = Pt(0)
    p_title.paragraph_format.space_after = Pt(6)
    p_title.paragraph_format.line_spacing = 1.12
    r_title = p_title.add_run("Spesifikasi Teknis Sistem Pemantauan Kualitas Udara Ruangan UdaraKita 3D")
    r_title.font.name = "Calibri"
    r_title.font.size = Pt(18)
    r_title.font.bold = True
    r_title.font.color.rgb = C_INK

    p_sub = doc.add_paragraph()
    p_sub.paragraph_format.space_before = Pt(0)
    p_sub.paragraph_format.space_after = Pt(12)
    p_sub.paragraph_format.line_spacing = 1.2
    r_sub = p_sub.add_run(
        "Rincian lengkap arsitektur komunikasi, kecepatan dan latensi, kapasitas penyimpanan (storage), "
        "kuota bandwidth, protokol transmisi, keamanan basis data Firebase Realtime Database (Spark Plan), "
        "perangkat keras NodeMCU ESP8266, serta dashboard admin web 3D."
    )
    r_sub.font.name = "Calibri"
    r_sub.font.size = Pt(10)
    r_sub.font.color.rgb = C_SUB
    add_bottom_border(p_sub, HEX_ACCENT, "12")

    # Tabel Metadata Dokumen
    add_styled_table(
        doc,
        ["Atribut Dokumen", "Keterangan Teknis"],
        [
            ["Nama Sistem / Alat", "UdaraKita — Sistem Pemantauan Kualitas Udara Ruangan Berbasis IoT & Digital Twin 3D"],
            ["Tim Pengembang", "Kelompok 7 (Proyek Internet of Things)"],
            ["Platform Cloud & Database", "Firebase Realtime Database — Spark Plan (Gratis Permanen, Region asia-southeast1 / Singapura)"],
            ["Protokol Komunikasi", "Uplink NodeMCU: HTTPS REST API (TLS 1.2 BearSSL)  |  Downlink Web: Server-Sent Events (SSE)"],
            ["Hosting Dashboard Web", "GitHub Pages (Gratis, 100 GB/bulan soft bandwidth, HTTPS otomatis) · Alternatif: Firebase Hosting / Netlify"],
            ["Firmware & Pinout", "Firmware/UdaraKitaWeb/UdaraKitaWeb.ino (Pinout identik 100% dengan Rencana 1 Blynk, tanpa ubah kabel)"],
            ["Tanggal Pembaruan", "28 November 2026 (Berdasarkan dokumentasi resmi Firebase & GitHub Pages)"],
        ],
        [5.2, 11.4],
    )

    # ================= BAB 1: ARSITEKTUR & PROTOKOL =================
    add_h1(doc, "1.", "Arsitektur Sistem & Protokol Komunikasi")
    add_body(
        doc,
        "Sistem UdaraKita Rencana 2 menghubungkan perangkat sensor fisik NodeMCU V3 (ESP8266) ke Dashboard "
        "Admin Web 3D melalui Firebase Realtime Database (RTDB). Desain ini memanfaatkan REST API bawaan "
        "Firebase di sisi mikrokontroler sehingga tidak memerlukan pustaka Firebase pihak ketiga yang berat "
        "memori, sekaligus memanfaatkan Server-Sent Events (SSE) di sisi browser untuk pembaruan data real-time "
        "secara dorong (push) tanpa polling berulang."
    )

    add_h2(doc, "1.1 Alur Data End-to-End")
    add_code_block(
        doc,
        "[MQ-135 (A0) + DHT11 (D2)]  -->  [NodeMCU ESP8266 (80 MHz)]  -->  [Layar Lokal LCD TFT 1,44\" + LED D1/D8]\n"
        "                                          |\n"
        "                         Wi-Fi 2,4 GHz + HTTPS REST (TLS BearSSL)\n"
        "                    PUT /latest (5 dtk) | GET /commands | POST /history (30 dtk)\n"
        "                                          v\n"
        "                 [Firebase Realtime Database · asia-southeast1 (Singapura)]\n"
        "                                          |\n"
        "                  HTTPS SSE (EventSource Push) + PATCH /commands\n"
        "                                          v\n"
        "          [Dashboard Admin Web 3D (Three.js WebGL + 6 Grafik HiDPI · GitHub Pages)]"
    )

    add_h2(doc, "1.2 Rincian Spesifikasi Protokol")
    add_styled_table(
        doc,
        ["Jalur Komunikasi", "Protokol & Metode", "Interval / Pemicu", "Keterangan Implementasi"],
        [
            [
                "NodeMCU -> Firebase (Telemetri Terkini)",
                "HTTPS REST API (HTTP/1.1 + TLS BearSSL), metode PUT",
                "Setiap 5 detik (CLOUD_SEND_MS = 5000 ms)",
                "Menimpa node udarakita/device07/latest.json dengan payload JSON terbaru (~300 byte); sangat hemat storage."
            ],
            [
                "NodeMCU -> Firebase (Rekaman Histori)",
                "HTTPS REST API, metode POST",
                "Setiap 30 detik (HISTORY_PUSH_MS = 30000 ms)",
                "Menambah entri baru ber-ID kronologis otomatis ke udarakita/device07/history.json hanya saat sensor valid."
            ],
            [
                "NodeMCU <-> Firebase (Perintah Jarak Jauh)",
                "HTTPS REST API, metode GET lalu PATCH",
                "Setiap 5 detik setelah PUT sukses",
                "Membaca flag confirmConditioning & startBaseline pada commands.json lalu mereset flag menjadi false via PATCH."
            ],
            [
                "Firebase -> Web 3D (Streaming Live)",
                "HTTPS Server-Sent Events (SSE / EventSource)",
                "Real-time (push otomatis pada event put & patch)",
                "Koneksi persisten ringan standar W3C; browser langsung memperbarui 3D room, TFT mirror, & grafik saat data masuk."
            ],
            [
                "Web 3D -> Firebase (Histori & Kontrol Admin)",
                "HTTPS REST API (GET limitToLast=36 & PATCH)",
                "Saat buka/koneksi awal & saat admin klik perintah",
                "Mengambil 36 sampel terakhir untuk grafik awal dan mengirim perintah kalibrasi jarak jauh ke NodeMCU."
            ],
            [
                "NodeMCU -> LCD TFT 1,44\" ST7735",
                "SPI Hardware (SCK=D5, MOSI=D7, CS=D3, DC=D4, RST=D0)",
                "Refresh lokal setiap 1 detik (partial redraw)",
                "Tetap menampilkan suhu, kelembapan, ADC, rasio, & status secara lokal meskipun Wi-Fi terputus."
            ],
        ],
        [3.3, 3.6, 3.1, 6.6],
    )

    add_h2(doc, "1.3 Alasan Pemilihan Firebase RTDB Dibanding Alternatif Gratis Lain")
    add_styled_table(
        doc,
        ["Platform (Paket Gratis)", "Protokol Utama", "Limitasi Utama", "Alasan Keputusan"],
        [
            [
                "Firebase Realtime Database (Spark Plan) — DIPILIH",
                "HTTPS REST + SSE + WebSocket",
                "1 GB storage, 10 GB/bln download, 100 koneksi serentak, tanpa kartu kredit, TIDAK auto-pause",
                "Setup cepat (~3 menit), dukungan SSE real-time bawaan browser, ringan di ESP8266, data tidak dibekukan saat tidak aktif."
            ],
            [
                "Supabase (Free Plan)",
                "HTTPS REST (PostgREST) + WebSocket",
                "500 MB DB, 5 GB egress, proyek di-pause otomatis setelah 7 hari tidak aktif",
                "Kurang cocok untuk demo kampus berkala karena proyek dapat tertidur jika seminggu tidak diakses."
            ],
            [
                "HiveMQ Cloud Serverless",
                "MQTT over TLS (port 8883)",
                "Layanan Serverless Free berstatus End of Life (cluster baru tidak tersedia) & tanpa database histori",
                "Membutuhkan database tambahan terpisah untuk grafik histori dan cluster gratis baru sudah ditutup."
            ],
            [
                "GitHub Pages (Hosting Web) — DIPILIH",
                "HTTPS (CDN Global)",
                "100 GB/bln soft bandwidth, ukuran situs maks. 1 GB, HTTPS otomatis",
                "Terintegrasi langsung dengan repositori Tugas-IoT tanpa akun tambahan dan kuota bandwidth jauh lebih besar dari Netlify Free (300 kredit/bln)."
            ],
        ],
        [3.7, 2.9, 4.7, 5.3],
    )

    # ================= BAB 2: KECEPATAN, LATENSI, & THROUGHPUT =================
    add_h1(doc, "2.", "Spesifikasi Kecepatan, Latensi, & Throughput")
    add_body(
        doc,
        "Kecepatan sistem dipengaruhi oleh dua sisi: waktu respons lokal pada mikrokontroler serta latensi "
        "jaringan menuju server cloud. Dengan menempatkan instance Firebase Realtime Database pada region "
        "asia-southeast1 (Singapura), jarak jaringan dari Indonesia dipangkas secara signifikan dibandingkan "
        "server default Amerika Serikat (us-central1)."
    )

    add_styled_table(
        doc,
        ["Parameter Kecepatan / Kinerja", "Nilai Spesifikasi", "Keterangan & Dampak Operasional"],
        [
            ["Region Server Database", "asia-southeast1 (Singapura)", "RTT jaringan tipikal dari ISP Indonesia 15–45 ms (jauh lebih cepat dibanding ~220–280 ms ke server AS)."],
            ["Kecepatan Sampling ADC MQ-135", "20 Hz (tiap 50 ms), dirata-ratakan tiap 1 detik", "20 sampel analog dirata-ratakan untuk meredam noise listrik sebelum dihitung rasionya."],
            ["Kecepatan Pembacaan DHT11", "0,4 Hz (tiap 2,5 detik)", "Sesuai batas fisik sensor DHT11 (minimum 2 detik per pembacaan) agar pembacaan selalu stabil."],
            ["Kecepatan Refresh Layar TFT Lokal", "1 Hz (tiap 1 detik) + partial redraw", "Hanya menggambar ulang area angka yang berubah agar bebas kedip dan tidak menghambat Wi-Fi."],
            ["Waktu Transaksi HTTPS ESP8266", "Tipikal 350–900 ms (batas timeout 3.500 ms)", "Menggunakan BearSSL buffer hemat RAM (RX 1024 B, TX 512 B) agar heap ESP8266 tetap aman."],
            ["Latensi Propagasi Cloud -> Browser", "Tipikal 30–150 ms (EventSource SSE)", "Perubahan pada /latest langsung didorong ke semua browser admin tanpa menunggu interval polling."],
            ["Total Latensi End-to-End Sensor -> Web", "1–6 detik (lokal TFT & LED <= 1 detik)", "Dipengaruhi posisi perubahan di dalam siklus pengiriman 5 detik (CLOUD_SEND_MS = 5000 ms)."],
            ["Kapasitas Tulis (Write Throughput) RTDB", "Hingga ~1.000 operasi tulis / detik", "1 node UdaraKita hanya memakai ~0,23 tulis/detik (<0,03% kapasitas instance Firebase RTDB)."],
            ["Kapasitas Siar Baca (Broadcast) RTDB", "Hingga ~100.000 respons / detik", "Mampu menyiarkan pembaruan real-time ke seluruh 100 koneksi serentak Spark Plan secara mulus."],
            ["Ukuran Maksimum 1 Request Tulis", "256 MB (REST API) / 16 MB (SDK)", "Payload JSON UdaraKita hanya ~260–340 byte (<0,0002% batas maksimum)."],
            ["Kecepatan Render Dashboard Web 3D", "Target 60 FPS (Three.js WebGL + HiDPI Canvas)", "Menggunakan requestAnimationFrame dan pembatasan pixelRatio <= 2 agar halus di laptop standar."],
        ],
        [4.8, 4.4, 7.4],
    )

    # ================= BAB 3: STORAGE, BANDWIDTH, & ESTIMASI =================
    add_h1(doc, "3.", "Spesifikasi Penyimpanan (Storage), Bandwidth, & Estimasi Kuota")
    add_body(
        doc,
        "Firebase Realtime Database Spark Plan bersifat gratis permanen tanpa kewajiban kartu kredit. "
        "Jika kuota 1 GB storage atau 10 GB/bulan download terlampaui, Firebase tidak menagih biaya melainkan "
        "menjeda sementara akses database hingga kuota dibersihkan atau berganti siklus bulanan."
    )

    add_h2(doc, "3.1 Kuota Resmi Firebase RTDB (Spark Plan) & GitHub Pages")
    add_styled_table(
        doc,
        ["Sumber Daya", "Batas Gratis Resmi", "Pemakaian Estimasi (1 Node 24/7)", "Margin Kelonggaran"],
        [
            ["Storage Firebase RTDB", "1 GB (1.024 MB)", "~34,56 MB / bulan (history tiap 30 dtk)", "Terpakai ~3,4% per bulan (cukup >2,3 tahun nonstop)"],
            ["Download / Egress RTDB", "10 GB / bulan", "~0,78 GB / bulan (1 admin pantau live 24 jam)", "Terpakai ~7,8% per bulan (sangat lega)"],
            ["Koneksi Serentak RTDB", "100 koneksi bersamaan", "1–10 browser admin + 1 node REST", "Tersisa >90 koneksi bersamaan"],
            ["Bandwidth Hosting Web (GitHub Pages)", "100 GB / bulan (soft limit)", "<0,05 GB / bulan (aset web <100 KB lokal)", "Terpakai <0,1% per bulan"],
            ["Ukuran Situs Hosting (GitHub Pages)", "Maks. 1 GB", "<0,5 MB (folder web-dashboard)", "Terpakai <0,05% batas situs"],
        ],
        [4.0, 3.6, 4.6, 4.4],
    )

    add_h2(doc, "3.2 Rincian Perhitungan Matematis Konsumsi Storage & Bandwidth")
    add_bullet(
        doc,
        "Ukuran Payload JSON Telemetri: ",
        "Satu objek JSON dari buildTelemetryJson() (berisi device, state, notice, temperature, humidity, adc, "
        "baseline, ratio, dht_valid, mq_valid, conditioned, uptime) berukuran rata-rata ~280–340 byte. "
        "Dengan overhead kunci pushId dan indeks Firebase (~100 byte), total konservatif dihitung 400 byte per entri."
    )
    add_bullet(
        doc,
        "Konsumsi Storage Node /latest: ",
        "Konstan sekitar 400 byte (0,0004 MB) karena selalu ditimpa menggunakan metode HTTP PUT setiap 5 detik."
    )
    add_bullet(
        doc,
        "Konsumsi Storage Node /history (interval 30 detik, aktif 24 jam): ",
        "2 entri/menit x 60 = 120 entri/jam (48 KB/jam) -> 2.880 entri/hari (1,15 MB/hari) -> "
        "86.400 entri/bulan (34,56 MB/bulan). Untuk mencapai batas 1 GB dibutuhkan ~29,6 bulan operasi nonstop "
        "tanpa pembersihan histori."
    )
    add_bullet(
        doc,
        "Konsumsi Bandwidth Download (Egress): ",
        "Firebase menghitung ukuran data JSON ditambah overhead enkripsi TLS/HTTP (~1,5 KB per event SSE). "
        "Jika 1 admin membuka halaman live 24 jam nonstop (17.280 event/hari), total unduhan hanya ~25,9 MB/hari "
        "atau ~0,78 GB/bulan. Untuk pemakaian normal 5 admin masing-masing 8 jam/hari, total egress sekitar "
        "1,3 GB/bulan (13% dari kuota gratis 10 GB/bulan)."
    )

    add_callout(
        doc,
        "Catatan Skalabilitas (Jika Beralih ke Blaze Plan di Masa Depan)",
        "Jika suatu saat sistem dikembangkan untuk puluhan ruangan (>100 koneksi bersamaan), paket Blaze "
        "(pay-as-you-go) tetap mempertahankan jatah gratis 1 GB storage dan 10 GB/bulan download, mendukung "
        "hingga 200.000 koneksi serentak per database, dengan tarif kelebihan storage $5,00/GB/bulan."
    )

    # ================= BAB 4: SKEMA DATA & KEAMANAN =================
    add_h1(doc, "4.", "Struktur Skema Data JSON, State Machine, & Keamanan")

    add_h2(doc, "4.1 Struktur Pohon Data Firebase Realtime Database")
    add_code_block(
        doc,
        "{\n"
        "  \"udarakita\": {\n"
        "    \"device07\": {\n"
        "      \"latest\": {\n"
        "        \"device\": \"k7-a1b2c3\",\n"
        "        \"state\": \"normal\",\n"
        "        \"notice\": \"Baseline tersimpan untuk sesi ini.\",\n"
        "        \"temperature\": 26.5,\n"
        "        \"humidity\": 58.0,\n"
        "        \"adc\": 312.4,\n"
        "        \"baseline\": 308.0,\n"
        "        \"ratio\": 1.014,\n"
        "        \"dht_valid\": true,\n"
        "        \"mq_valid\": true,\n"
        "        \"conditioned\": true,\n"
        "        \"uptime\": 1845\n"
        "      },\n"
        "      \"history\": {\n"
        "        \"-ONx7aB9...\": { \"state\": \"normal\", \"temperature\": 26.5, \"adc\": 312.4, \"uptime\": 1830 }\n"
        "      },\n"
        "      \"commands\": {\n"
        "        \"confirmConditioning\": false,\n"
        "        \"startBaseline\": false,\n"
        "        \"requestedAt\": 1795869000000\n"
        "      }\n"
        "    }\n"
        "  }\n"
        "}"
    )

    add_h2(doc, "4.2 Aturan Keamanan (database.rules.json) & Praktik Pengamanan")
    add_styled_table(
        doc,
        ["Lapisan Keamanan", "Implementasi Saat Ini (Prototipe Siap Demo)", "Rekomendasi Peningkatan Produksi"],
        [
            [
                "Akses Root Database",
                "Root (\".read\": false, \".write\": false) dikunci penuh; hanya jalur udarakita/$deviceId yang dibuka dengan validasi skema (.validate).",
                "Tambahkan Firebase Auth (auth != null) atau token secret khusus perangkat agar hanya node terdaftar yang boleh menulis."
            ],
            [
                "Validasi Tipe Data Server-Side",
                "Node latest & history memvalidasi keberadaan field wajib (state string & uptime number) lewat database.rules.json.",
                "Tambahkan batas rentang numerik ketat dan Cloud Function / pembersihan berkala history > 30 hari."
            ],
            [
                "Enkripsi Transmisi (TLS)",
                "Seluruh lalu lintas NodeMCU dan Browser berjalan di atas HTTPS (TLS 1.2+). NodeMCU menggunakan BearSSL setInsecure() untuk keandalan demo.",
                "Pasang sertifikat Root CA Google Trust Services menggunakan client.setTrustAnchors() pada firmware ESP8266."
            ],
            [
                "Kredensial Wi-Fi & Database",
                "Config.h di repositori publik selalu dikosongkan; URL Firebase di dashboard disimpan lokal di localStorage browser.",
                "Gunakan WiFiManager portal konfigurasi saat produksi massal agar kredensial tidak tertanam di source code."
            ],
            [
                "Gerbang Login Admin Web",
                "Halaman login admin dengan verifikasi hash lokal, manajemen sesi (localStorage/sessionStorage), log aktivitas, & fitur ubah sandi lokal.",
                "Hubungkan ke Firebase Authentication (Email/Password) untuk otentikasi multi-admin berbasis server."
            ],
        ],
        [3.4, 6.6, 6.6],
    )

    add_h2(doc, "4.3 Logika Kalibrasi & State Machine Sensor (SensorLogic.h)")
    add_styled_table(
        doc,
        ["Status Firmware", "Kondisi Pemicu", "Indikator LED & Rekomendasi"],
        [
            ["conditioning", "Sensor baru belum dikonfirmasi masa burn-in/conditioning >48 jam (EEPROM).", "Kedua LED mati · Konfirmasi lewat tombol di dashboard."],
            ["warming", "Waktu aktif < 600 detik (10 menit pemanasan pemanas MQ-135).", "Kedua LED mati · Tunggu stabilisasi pemanas internal."],
            ["sensor_error", "DHT11 di luar 0–50 °C / 0–100% RH atau MQ-135 di luar 3–999 ADC.", "Kedua LED mati · Periksa kabel pin D2, A0, dan suplai daya."],
            ["calibrating", "Sedang merekam sampel udara normal selama 60 detik (syarat >=20 sampel, CV <=10%).", "Kedua LED mati · Jaga udara sekitar stabil."],
            ["baseline_required", "Pemanasan selesai tetapi baseline sesi ini belum diambil.", "Kedua LED mati · Klik 'Ambil Baseline 60 dtk'."],
            ["normal", "Baseline tersimpan dan rasio ADC/baseline berada di zona stabil (< 1,15x).", "LED Hijau (D1) menyala · Kondisi ruangan tenang."],
            ["elevated", "Rasio ADC/baseline > 1,30x bertahan minimal 10 detik berturut-turut (histeresis).", "LED Merah (D8) menyala · Disarankan membuka ventilasi."],
        ],
        [3.2, 7.0, 6.4],
    )

    # ================= BAB 5: HARDWARE & DASHBOARD WEB 3D =================
    add_h1(doc, "5.", "Spesifikasi Perangkat Keras & Dashboard Web 3D")

    add_h2(doc, "5.1 Spesifikasi Perangkat Keras (Pinout Identik Rencana 1 & Rencana 2)")
    add_styled_table(
        doc,
        ["Komponen", "Spesifikasi Utama", "Pin Koneksi NodeMCU", "Catu Daya"],
        [
            ["NodeMCU V3 (ESP8266)", "MCU ESP-12E 32-bit 80 MHz, Flash 4 MB, RAM ~80 KB, Wi-Fi 802.11 b/g/n 2,4 GHz", "Unit pengendali utama (USB 5 V)", "5 V USB (logika 3,3 V)"],
            ["Sensor Gas MQ-135", "Sensor gas semikonduktor SnO2 sensitif NH3, NOx, alkohol, benzena, asap, CO2 relatif", "Pin A0 melalui pembagi 47 kOhm / 10 kOhm", "5 V (VU / Vin)"],
            ["Sensor Suhu & Lembap DHT11", "Rentang 0–50 °C (±2 °C), 20–90 %RH (±5 %RH), dipasang >=10 cm dari MQ-135", "Pin D2 (GPIO4)", "3,3 V"],
            ["LCD TFT 1,44\" SPI (MCUDEV_TFT1.44)", "Driver ST7735, resolusi 128x128 RGB565, PCB hijau V3.0 (tanpa regulator 5 V)", "SC->D5, DI->D7, CS->D3, RS->D4, RST->D0", "Wajib 3,3 V (VCC & BLK)"],
            ["LED Indikator Hijau & Merah", "LED 5 mm sebagai indikator cepat status ruangan secara lokal", "Hijau -> D1 (GPIO5), Merah -> D8 (GPIO15) + R 1 kOhm", "3,3 V GPIO"],
        ],
        [3.9, 5.7, 4.4, 2.6],
    )

    add_h2(doc, "5.2 Spesifikasi Aplikasi Dashboard Admin Web 3D")
    add_styled_table(
        doc,
        ["Aspek Aplikasi Web", "Spesifikasi Teknis"],
        [
            ["Teknologi Frontend", "HTML5, CSS3 Custom Design System, ES2022 JavaScript Modules (tanpa build step — langsung jalan di GitHub Pages)."],
            ["Mesin 3D & Interaksi", "Three.js r170 (WebGL, PCFSoftShadowMap, ACESFilmicToneMapping) + Raycaster klik langsung 5 objek 3D (NodeMCU+TFT, MQ-135, DHT11, LED, Ventilasi) ke modal dashboard detail lalu kembali ke 3D."],
            ["Visualisasi Data & Grafik", "6 visualisasi HiDPI Retina: 4 kartu KPI + mini sparkline, Arc Gauge Indeks Kualitas, Grafik Area Gas + garis Baseline & Ambang 1,30x (hover crosshair), Donut distribusi status sesi, Grafik dua sumbu Suhu & Kelembapan, Diagram Batang interval gas, & Tabel log telemetri terbaru."],
            ["Sistem Desain & Tema", "Pure-Neutral Warm Porcelain (Mode Terang) & Obsidian-Graphite (Mode Gelap), tanpa garis kisi 3D (zero wireframe grid), responsif desktop 1440px hingga mobile 390px."],
            ["Fitur Admin & Ekspor", "Halaman Login Admin bersih, manajemen sesi, log aktivitas sesi, ubah sandi lokal, koneksi Firebase Live/Simulasi, serta ekspor data CSV dan JSON."],
        ],
        [4.2, 12.4],
    )

    # ================= BAB 6: KONFIGURASI FIREBASE SIAP DEPLOY =================
    add_h1(doc, "6.", "Konfigurasi Firebase Proyek & Panduan Aktivasi")
    add_body(
        doc,
        "Seluruh berkas infrastruktur Firebase telah disiapkan langsung di direktori proyek agar deployment "
        "aturan keamanan (database.rules.json) dan pembuatan database dapat dijalankan dalam satu perintah "
        "setelah sesi otentikasi Google pada Firebase CLI diperbarui."
    )

    add_styled_table(
        doc,
        ["Berkas Konfigurasi", "Fungsi Utama"],
        [
            ["firebase.json", "Menghubungkan aturan database.rules.json dan folder web-dashboard untuk Firebase CLI."],
            ["database.rules.json", "Aturan keamanan Firebase RTDB tervalidasi (mengunci root, memvalidasi tipe field latest, history, & commands)."],
            ["setup_firebase.ps1", "Skrip otomatisasi PowerShell untuk login ulang Firebase CLI, membuat proyek Spark gratis, membuat database asia-southeast1, dan men-deploy rules."],
            ["Firmware/UdaraKitaWeb/Config.h", "Templat kredensial lokal Wi-Fi & FIREBASE_DB_URL untuk di-upload ke NodeMCU (tidak menyertakan rahasia di repo publik)."],
        ],
        [5.2, 11.4],
    )

    add_h2(doc, "6.1 Menjalankan Setup Otomatis Firebase CLI (1 Perintah)")
    add_code_block(
        doc,
        "cd D:\\IoT\\Kelompok7_Udara\n"
        ".\\setup_firebase.ps1"
    )
    add_body(
        doc,
        "Skrip akan membuka halaman login Google Anda secara aman (firebase login --reauth), membuat proyek "
        "Firebase Spark gratis, mengaktifkan Realtime Database di Singapura (asia-southeast1), menerapkan "
        "database.rules.json, dan mencetak Database URL yang siap ditempel ke Config.h serta menu Cloud di Dashboard Web 3D.",
        space_after=4,
    )

    for out_path in out_paths:
        p = Path(out_path)
        p.parent.mkdir(parents=True, exist_ok=True)
        doc.save(str(p))
        print(f"Saved: {p} ({p.stat().st_size} bytes)")


if __name__ == "__main__":
    build_doc([
        r"D:\IoT\Kelompok7_Udara\Spesifikasi_Teknis_Sistem_UdaraKita_3D.docx",
        r"D:\IoT\Tugas-IoT-github\Spesifikasi_Teknis_Sistem_UdaraKita_3D.docx",
    ])
