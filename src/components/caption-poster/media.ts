import manifest from "./manifest.json";

export const mediaRoot = "/home/caption-poster/";
export const samples = manifest.files;
export const finishedFile = "09-export-studio-boxed.mp4";
export const finishedPoster = "09-export-studio-boxed.webp";
export const styles = ["Clean", "Highlight", "Boxed", "Kinetic", "Bold Stack", "Quiet Serif", "Soft Editorial", "Neon Trace", "Editorial Stack"] as const;
export type Sample = (typeof samples)[number];
export type Cue = Sample["cues"][number];
export type CaptionStyle = (typeof styles)[number];

export function styleClass(style: CaptionStyle) {
  return `cp-caption cp-${style.toLowerCase().replaceAll(" ", "-")}`;
}
