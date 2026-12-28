import webPackage from "../package.json";
import desktopPackage from "../src-tauri/digient-desktop-package.json";

export const WEB_VERSION = webPackage.version;
export const PRODUCT_NAME = "Digient Works" as const;
export const WEB_NAME = "Digient Web" as const;

/** Name and version of this packaged desktop distribution. */
export const APP_DISTRIBUTION_NAME = "Digient Desktop" as const;
export const APP_REPOSITORY = "digient-work/digient" as const;
export const APP_REPOSITORY_URL = `https://github.com/${APP_REPOSITORY}` as const;
export const APP_RELEASES_URL = `${APP_REPOSITORY_URL}/releases` as const;
export const APP_VERSION = desktopPackage.version;
export const APP_VERSION_DISPLAY = APP_VERSION;
