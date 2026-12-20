/** Messages from the OpenCode binary download and install service. */
export const electronBinary = {
  "{message} ({count} attempts)": "{message} ({count} percobaan)",
  "{name} is {size} of {expected} bytes": "{name} berukuran {size} dari {expected} byte",
  "{name} is empty": "{name} kosong",
  "{name} is locked ({code})": "{name} terkunci ({code})",
  "{name} is missing": "{name} tidak ditemukan",
  "{name} is not a file": "{name} bukan file",
  "{name} vanished": "{name} hilang",
  aborted: "dibatalkan",
  "Failed to create a temporary OpenCode directory": "Gagal membuat direktori sementara OpenCode",
  "Failed to create the OpenCode cache directory": "Gagal membuat direktori cache OpenCode",
  "Failed to create the OpenCode installation directory":
    "Gagal membuat direktori instalasi OpenCode",
  "Failed to extract the OpenCode archive: {cause}": "Gagal mengekstrak arsip OpenCode: {cause}",
  "Failed to extract the OpenCode archive: {problem} after extraction with {free} MB free, {needed} MB needed":
    "Gagal mengekstrak arsip OpenCode: {problem} setelah ekstraksi dengan {free} MB tersedia, {needed} MB dibutuhkan",
  "Failed to extract the OpenCode archive: {problem} after extraction, likely removed by security software":
    "Gagal mengekstrak arsip OpenCode: {problem} setelah ekstraksi, kemungkinan dihapus oleh perangkat lunak keamanan",
  "Failed to hash {path}: {cause}": "Gagal menghitung hash {path}: {cause}",
  "Failed to inspect the extracted OpenCode binary: {cause}":
    "Gagal memeriksa binary OpenCode hasil ekstraksi: {cause}",
  "Failed to make the OpenCode binary executable": "Gagal membuat binary OpenCode dapat dieksekusi",
  "Failed to publish the OpenCode installation: {cause}":
    "Gagal menerbitkan instalasi OpenCode: {cause}",
  "Failed to publish the OpenCode installation: {cause} ({count} attempts)":
    "Gagal menerbitkan instalasi OpenCode: {cause} ({count} percobaan)",
  "Failed to replace the cached OpenCode version: {cause}":
    "Gagal mengganti versi OpenCode yang di-cache: {cause}",
  "Failed to replace the cached OpenCode version: {cause} ({count} attempts)":
    "Gagal mengganti versi OpenCode yang di-cache: {cause} ({count} percobaan)",
  "Failed to write OpenCode cache metadata": "Gagal menulis metadata cache OpenCode",
  "Failed to write the OpenCode archive": "Gagal menulis arsip OpenCode",
  "GitHub release lookup failed": "Pencarian rilis GitHub gagal",
  "GitHub release lookup failed with {detail}": "Pencarian rilis GitHub gagal dengan {detail}",
  "GitHub returned an invalid release list": "GitHub mengembalikan daftar rilis yang tidak valid",
  "it has already failed to run on this computer": "ini sudah gagal dijalankan di komputer ini",
  "No pinned OpenCode release for {platform}/{arch}":
    "Tidak ada rilis OpenCode yang dipatok untuk {platform}/{arch}",
  "No stable OpenCode {major}.{minor}.x release is available for {asset}":
    "Tidak ada rilis OpenCode {major}.{minor}.x yang stabil untuk {asset}",
  "Not enough free disk space to install OpenCode: {free} MB free, {needed} MB needed":
    "Ruang disk kosong tidak cukup untuk memasang OpenCode: {free} MB tersedia, {needed} MB dibutuhkan",
  "OpenCode does not provide a supported binary for {platform}/{arch}":
    "OpenCode tidak menyediakan binary yang didukung untuk {platform}/{arch}",
  "OpenCode download failed": "Unduhan OpenCode gagal",
  "OpenCode download failed with {detail}": "Unduhan OpenCode gagal dengan {detail}",
  "OpenCode returned an unreadable download":
    "OpenCode mengembalikan unduhan yang tidak bisa dibaca",
  "stalled, no data for {seconds} seconds ({received} MB received)":
    "macet, tidak ada data selama {seconds} detik ({received} MB diterima)",
  "The downloaded OpenCode archive failed SHA-256 verification":
    "Arsip OpenCode yang diunduh gagal verifikasi SHA-256",
  "the server answered {status}": "server menjawab {status}",
  "the server sent the wrong part of the file": "server mengirim bagian file yang salah",
  "timed out after {seconds} seconds": "waktu habis setelah {seconds} detik",
  "Unable to download a verified OpenCode {major}.{minor}.x release and no cached copy is available. Release check: {message} (reason: {reason})":
    "Tidak dapat mengunduh rilis OpenCode {major}.{minor}.x yang terverifikasi dan tidak ada salinan cache yang tersedia. Pemeriksaan rilis: {message} (reason: {reason})",
  "Unable to download a verified OpenCode {major}.{minor}.x release and no cached copy is available. Release check: {message}. Pinned v{version}: {pinned} (reason: {reason})":
    "Tidak dapat mengunduh rilis OpenCode {major}.{minor}.x yang terverifikasi dan tidak ada salinan cache yang tersedia. Pemeriksaan rilis: {message}. Versi yang dipatok v{version}: {pinned} (reason: {reason})",
};
