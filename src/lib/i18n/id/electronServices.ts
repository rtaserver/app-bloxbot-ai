/** Messages from Electron's OpenCode, Blender and upload services. */
export const electronServices = {
  // OpenCode
  "OpenCode exited during startup with code {code}":
    "OpenCode berhenti saat memulai dengan kode {code}",
  "OpenCode's database in {folder} is in use by another program. Close any other copy of BloxBot or OpenCode, or restart your computer, then try again (reason: database_locked)":
    "Database OpenCode di {folder} sedang dipakai program lain. Tutup salinan BloxBot atau OpenCode lainnya, atau mulai ulang komputer, lalu coba lagi (reason: database_locked)",
  "OpenCode couldn't read or write its database in {folder}. Make sure the drive has free space and that antivirus or a sync app isn't holding that folder, then try again (reason: database_io)":
    "OpenCode tidak bisa membaca atau menulis databasenya di {folder}. Pastikan drive punya ruang kosong dan antivirus atau aplikasi sinkronisasi tidak menahan folder itu, lalu coba lagi (reason: database_io)",
  "OpenCode is listening on multiple loopback ports: {ports}":
    "OpenCode mendengarkan di beberapa port loopback: {ports}",
  "Failed to spawn OpenCode: {reason}": "Gagal menjalankan OpenCode: {reason}",
  "OpenCode started without a process ID": "OpenCode dimulai tanpa ID proses",
  "OpenCode did not open a listening port within {seconds} seconds. No port in its output, {netstat}":
    "OpenCode tidak membuka port pendengar dalam {seconds} detik. Tidak ada port di outputnya, {netstat}",
  "OpenCode did not become healthy on port {port} within {seconds} seconds. Last check: {lastCheck}":
    "OpenCode tidak lolos pemeriksaan kesehatan di port {port} dalam {seconds} detik. Pemeriksaan terakhir: {lastCheck}",
  "Failed to create {directory}": "Gagal membuat {directory}",
  "Failed to write the OpenCode configuration": "Gagal menulis konfigurasi OpenCode",
  "Failed to generate OpenCode credentials": "Gagal membuat kredensial OpenCode",
  "Failed to start OpenCode": "Gagal memulai OpenCode",
  "OpenCode stopped unexpectedly with code {code}":
    "OpenCode berhenti tiba-tiba dengan kode {code}",

  // Blender
  "The download of {name} was refused (HTTP {status})": "Unduhan {name} ditolak (HTTP {status})",
  "{name} was bigger than expected": "{name} lebih besar dari yang diharapkan",
  "{name} didn't match its expected contents": "{name} tidak cocok dengan isi yang diharapkan",
  "Couldn't save {name}": "Gagal menyimpan {name}",
  "Couldn't download {name}": "Gagal mengunduh {name}",
  "Blender can't be set up on this computer": "Blender tidak bisa disiapkan di komputer ini",
  "This needs about 2 GB free": "Ini perlu sekitar 2 GB ruang kosong",
  "Setup was stopped": "Penyiapan dihentikan",
  "Blender couldn't be set up": "Blender tidak bisa disiapkan",

  // Studio MCP
  "Roblox Studio's MCP helper (StudioMCP.exe) is missing. Open Roblox Studio once so it installs its MCP helper, or update Studio.":
    "Helper MCP Roblox Studio (StudioMCP.exe) tidak ada. Buka Roblox Studio sekali agar helper MCP-nya terpasang, atau perbarui Studio.",
  "Roblox Studio's MCP helper (StudioMCP.exe) is missing. Open Roblox Studio once so it installs its MCP helper, or update Studio. Searched: {folders}":
    "Helper MCP Roblox Studio (StudioMCP.exe) tidak ada. Buka Roblox Studio sekali agar helper MCP-nya terpasang, atau perbarui Studio. Lokasi yang dicari: {folders}",
  "Studio MCP helper not found at {path}": "Helper MCP Studio tidak ditemukan di {path}",
  "Failed to connect to Studio MCP at startup": "Gagal terhubung ke Studio MCP saat memulai",
  "Failed to create the BloxBot workspace": "Gagal membuat workspace BloxBot",
  "Failed to create the BloxBot workspace (reason: {reason})":
    "Gagal membuat workspace BloxBot (reason: {reason})",
  "Failed to start Studio MCP broker": "Gagal memulai broker Studio MCP",
  "Studio MCP call failed": "Panggilan Studio MCP gagal",
};
