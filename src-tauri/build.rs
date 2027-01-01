fn main() {
    // Tauri embeds icons/icon.ico in the Windows executable at build time.
    // Watch the whole directory so tray and other platform icons stay in sync too.
    println!("cargo:rerun-if-changed=icons");
    tauri_build::build()
}
