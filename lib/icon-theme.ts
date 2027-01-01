// Semantic keys are freedesktop names where available. The original SVG
// or file icon stays in the DOM and is also the fallback for partial themes.
export const fileIconNames = {
  _file: "text-x-generic", _folder: "folder", _folder_open: "folder-open",
  bash: "application-x-shellscript", config: "text-x-config", css: "text-css",
  database: "application-x-sql", docker: "docker", env: "text-x-config", git: "git",
  graphql: "text-x-graphql", html: "text-html", javascript: "application-javascript",
  "javascript-react": "text-x-jsx", json: "application-json", lock: "text-x-config",
  "npm-lock": "npm", "bun-lock": "npm", next: "nextjs", eslint: "eslint",
  markdown: "text-markdown", "ms-word": "application-msword", pdf: "application-pdf",
  python: "text-x-python", rust: "text-x-rust", sass: "text-x-sass",
  terraform: "text-x-terraform", toml: "text-x-toml", typescript: "text-x-typescript",
  "typescript-react": "text-x-tsx", yaml: "application-x-yaml", go: "text-x-go",
} as const;

const aliases: Record<string, string> = {
  "document-new": "list-add gtk-new", "list-add": "add gtk-add",
  "folder-open": "folder-opened folder", "folder-download": "download document-save",
  "mail-message-new": "chat im-message-new internet-chat", "mail-send": "send go-up",
  "mail-attachment": "mail-attach insert-link", "edit-clear": "edit-delete",
  "edit-find": "system-search search", "edit-delete": "user-trash trash",
  "document-edit": "edit-rename edit", "window-close": "gtk-close dialog-close",
  "emblem-ok": "object-select dialog-ok checkmark", "pin": "view-pin emblem-favorite",
  "starred": "emblem-favorite favorite", "view-more": "view-more-horizontal open-menu",
  "sidebar-show": "view-sidetree sidebar-expand", "view-split-left-right": "view-split",
  "vcs-branch": "vcs-merge git-branch", "text-x-patch": "text-x-diff",
  "pan-down": "go-down", "pan-up": "go-up", "pan-end": "go-next",
  "view-list-tree": "view-list-tree-view view-list-details", "view-grid": "view-list-icons",
  "go-bottom": "go-down", "preferences-system": "configure settings preferences-other",
  "preferences-desktop-theme": "preferences-desktop-color applications-graphics",
  "system-users": "avatar-default user", "cpu": "processor computer",
  "application-x-addon": "preferences-plugin plugin", "face-thinking": "help-hint",
  "appointment-new": "x-office-calendar calendar", "appointment-soon": "clock",
  "view-task": "view-task-list checkbox-checked", "bookmarks": "user-bookmarks",
  "bookmark-new": "bookmark-add list-add", "mail-archive": "archive-insert package-x-generic",
  "view-hidden": "visibility-off", "view-reveal": "visibility-on",
  "image-svg": "image-svg+xml image-x-generic", "application-javascript": "text-javascript text-x-javascript",
  "application-x-shellscript": "text-x-script text-x-shellscript", "text-markdown": "text-x-markdown",
  "application-json": "text-x-json", "application-x-yaml": "text-x-yaml",
  "format-bold": "format-text-bold", "format-italic": "format-text-italic",
  "format-undo": "edit-undo", "format-redo": "edit-redo", "format-strike": "format-text-strikethrough",
  "format-code": "format-text-code", "format-quote": "format-text-quote format-text-blockquote",
  "format-text-quote": "format-text-blockquote", "application-x-sql": "application-sql text-x-sql",
  "format-ordered": "format-list-ordered", "format-bullet": "format-list-unordered",
  "format-task": "checkbox-checked",
};

export const iconKeys = [...new Set([
  ...Object.values(fileIconNames), ...Object.keys(aliases),
  ...`application-x-addon applications-development applications-graphics
  applications-system appointment-new appointment-soon avatar-default bookmark-new
  bookmarks computer cpu dialog-error dialog-information dialog-warning document-edit
  document-new document-open-recent drive-harddisk edit-clear edit-copy edit-delete
  edit-find edit-undo emblem-ok face-thinking folder folder-download folder-open
  format-justify-left format-text-quote go-bottom go-down go-next go-previous go-up
  help-contents image-svg image-x-generic insert-link list-add list-remove mail-archive
  mail-attachment mail-forward mail-message-new mail-send mail-unread
  media-playlist-repeat network-connect network-server office-chart-line pan-down
  pan-end pin preferences-desktop-theme preferences-system process-stop security-high
  sidebar-show starred system-log-out system-software-install system-users
  text-markdown text-x-generic text-x-patch text-x-script utilities-terminal vcs-branch
  video-display view-filter view-fullscreen view-grid view-hidden view-list-details
  view-list-tree view-more view-refresh view-restore view-reveal view-split-left-right
  view-task weather-clear weather-clear-night weather-storm web-browser window-close
  window-maximize window-minimize window-new window-restore zoom-fit-best zoom-in
  zoom-out`.trim().split(/\s+/),
])];

export function candidates(key: string) {
  const fallback = Object.hasOwn(aliases, key) ? aliases[key].split(" ") : [];
  if (Object.values<string>(fileIconNames).includes(key) && !["folder", "folder-open", "text-x-generic"].includes(key)) {
    fallback.push("text-x-generic");
  }
  return [key, ...fallback];
}

export type ThemeIcon = { png: string; mono: boolean };
export type IconTheme = {
  id: string; name: string; inherits: string[]; icons: Record<string, ThemeIcon>;
};
export type IconLibrary = { light: string; dark: string; themes: IconTheme[] };
export const defaultIcons: IconLibrary = { light: "", dark: "", themes: [] };
export const maxLibraryBytes = 12 * 1024 * 1024;
const validId = (s: unknown) => typeof s === "string" && s.length <= 160 && !/[\x00-\x1f/\\]/.test(s);
export function isIconLibrary(input: unknown): input is IconLibrary {
  const v = input as IconLibrary;
  return !!v && validId(v.light) && validId(v.dark) && Array.isArray(v.themes) && v.themes.length <= 32 &&
    v.themes.every(t => !!t && validId(t.id) && !!t.id && validId(t.name) && !!t.name &&
      Array.isArray(t.inherits) && t.inherits.length <= 64 && t.inherits.every(validId) &&
      !!t.icons && !Array.isArray(t.icons) && typeof t.icons === "object" &&
      Object.entries(t.icons).every(([key, icon]) => iconKeys.includes(key) && !!icon &&
        typeof icon.mono === "boolean" && typeof icon.png === "string" && icon.png.length < 40000 &&
        /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/u.test(icon.png)));
}

// Walk only installed parents. A theme can inherit itself through aliases.
export function resolvedIcons(library: IconLibrary, id: string) {
  const icons: Record<string, ThemeIcon> = {};
  const visited = new Set<string>();
  function visit(name: string) {
    if (!name || visited.has(name)) return;
    visited.add(name);
    const theme = library.themes.find(t => t.id === name) ?? library.themes.find(t => t.name === name);
    if (!theme) return;
    for (const [key, icon] of Object.entries(theme.icons)) icons[key] ??= icon;
    theme.inherits.forEach(visit);
  }
  if (library.themes.some(t => t.id === id)) {
    visit(id);
    visit("hicolor");
  }
  return icons;
}
