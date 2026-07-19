/**
 * Shared SVG path data for the small line icons used in page headers
 * (see src/components/PageHeader.astro), keyed by the page/section they
 * represent. Each value is the `d` attribute of a 24x24 viewBox icon
 * (stroke-based, no fill), drawn with `<path stroke-linecap="round" .../>`.
 */
export const ICONS = {
  domaines: "M12 4 3 8.5 12 13l9-4.5L12 4Zm-9 7 9 4.5 9-4.5M3 15l9 4.5 9-4.5",
  aPropos: "M3 21h18M4 21V10m16 11V10M4 10l8-6 8 6M7 10v7m4-7v7m4-7v7m4-7v7",
  contact: "M3 6.75A2.25 2.25 0 0 1 5.25 4.5h13.5A2.25 2.25 0 0 1 21 6.75m-18 0v10.5A2.25 2.25 0 0 0 5.25 19.5h13.5A2.25 2.25 0 0 0 21 17.25V6.75m-18 0 9 6.75 9-6.75",
  rendezVous: "M6.75 3v3M17.25 3v3M3.75 8.25h16.5M5.25 5.25h13.5a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H5.25a1.5 1.5 0 0 1-1.5-1.5v-12a1.5 1.5 0 0 1 1.5-1.5Z",
  tarifs: "M3 9.75 9.75 3H18a2.25 2.25 0 0 1 2.25 2.25v8.25L13.5 21 3 10.5v-.75Z M8.25 8.25h.008v.008H8.25V8.25Z",
  legal: "M7.5 3.75h6l4.5 4.5v10.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.5-1.5V5.25a1.5 1.5 0 0 1 1.5-1.5Z M13.5 3.75V8.25H18 M9 12.75h6M9 15.75h6",
  privacy: "M12 3 4.5 6v6c0 4.5 3.2 7.5 7.5 9 4.3-1.5 7.5-4.5 7.5-9V6L12 3Z M9.75 12l1.5 1.5 3-3",
  notFound: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M15 9l-2 5-5 2 2-5 5-2Z",
} as const;
