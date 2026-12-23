// Real renders of each theme, made by scripts/render-looks.mjs
const files = import.meta.glob<string>("./looks/*.jpg", { eager: true, import: "default", query: "?url" });
export const lookImage = (name: string): string | undefined => files[`./looks/${name}.jpg`];
