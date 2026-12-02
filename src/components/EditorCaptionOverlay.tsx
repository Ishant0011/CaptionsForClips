"use client";

import {
  applyCaptionCasing,
  computeCaptionLayout,
  hexToRgba,
  type CaptionStyleConfig,
  type EditorCue,
} from "@/lib/caption-editor";
import type { NormalizedCaptionWord } from "@/lib/uploads";

interface EditorCaptionOverlayProps {
  activeCue: EditorCue | null;
  activeWord: NormalizedCaptionWord | null;
  style: CaptionStyleConfig;
  currentTimeMs: number;
}

function buildTextShadow(
  outlineWidth: number,
  outlineColor: string,
  shadowStrength: "none" | "soft" | "strong",
  shadowColor: string,
  shadowOpacity: number
): string | undefined {
  const shadows: string[] = [];
  if (outlineWidth > 0) {
    const px = Math.min(.12, outlineWidth * .035);
    shadows.push(
      `-${px}em -${px}em 0 ${outlineColor}`,
      `${px}em -${px}em 0 ${outlineColor}`,
      `-${px}em ${px}em 0 ${outlineColor}`,
      `${px}em ${px}em 0 ${outlineColor}`
    );
  }
  const shadowAlpha = Math.max(0, Math.min(1, shadowOpacity / 100));
  if (shadowStrength === "strong" && shadowAlpha > 0) {
    shadows.push(
      `0 .16em .55em ${hexToRgba(shadowColor, shadowAlpha)}`,
      `0 .06em .16em ${hexToRgba(shadowColor, shadowAlpha)}`
    );
  } else if (shadowStrength === "soft" && shadowAlpha > 0) {
    shadows.push(`0 .1em .4em ${hexToRgba(shadowColor, shadowAlpha * 0.9)}`);
  }
  return shadows.length > 0 ? shadows.join(", ") : undefined;
}

export function EditorCaptionOverlay({
  activeCue,
  activeWord,
  style,
  currentTimeMs,
}: EditorCaptionOverlayProps) {
  if (!activeCue) return null;

  const layout = computeCaptionLayout(style);
  const useWordTiming =
    activeCue.timing_mode === "word" &&
    activeCue.words.length > 0 &&
    layout.emphasisMode !== "cue";

  const cueDurationMs = Math.max(1, activeCue.end_ms - activeCue.start_ms);
  const cueElapsedMs = Math.max(0, currentTimeMs - activeCue.start_ms);
  const slideEntranceMs = Math.min(160, Math.max(60, cueDurationMs * 0.3));
  const slideProgress =
    layout.kineticPreset === "slide-up"
      ? Math.max(0, Math.min(1, cueElapsedMs / slideEntranceMs))
      : 1;

  const containerStyle = {
    bottom: `${layout.bottomPercent}%`,
  };
  const slideWrapStyle =
    layout.kineticPreset === "slide-up"
      ? {
          transform: `translateY(${Math.round((1 - slideProgress) * 32)}%)`,
          opacity: Math.max(0.15, slideProgress),
        }
      : layout.kineticPreset === "blur-pop"
        ? {
            transform: `scale(${(0.92 + slideProgress * 0.08).toFixed(3)})`,
            filter: `blur(${((1 - slideProgress) * 5).toFixed(1)}px)`,
            opacity: Math.max(0.25, slideProgress),
          }
        : undefined;
  const responsiveFontSize =
    layout.fontSize === "sm"
      ? "min(4.6cqw, 8.8cqh)"
      : layout.fontSize === "lg"
        ? "min(6.2cqw, 12cqh)"
        : "min(5.4cqw, 10.4cqh)";
  const textShadow = buildTextShadow(
    layout.outlineWidth,
    layout.outlineColor,
    layout.shadowStrength,
    layout.shadowColor,
    layout.shadowOpacity
  );
  const highlightBgRgba = hexToRgba(
    layout.highlightBgColor,
    layout.highlightBgOpacity / 100
  );
  const bgRgba = layout.backgroundEnabled
    ? hexToRgba(layout.backgroundColor, layout.backgroundOpacity / 100)
    : "transparent";
  const bgDimRgba = layout.backgroundEnabled
    ? hexToRgba(
        layout.backgroundColor,
        (layout.backgroundOpacity * 0.72) / 100
      )
    : "transparent";

  const isLeft = layout.alignment === "left";
  const wrapperJustify = isLeft ? "justify-start" : "justify-center";
  const textAlignClass = isLeft ? "text-left" : "text-center";

  const bilingualLine =
    layout.bilingualEnabled && activeCue.translation?.trim() ? (
      <span
        data-testid="editor-caption-bilingual-line"
        className="mt-1 block max-w-full whitespace-pre-line rounded px-2 py-0.5 font-semibold leading-snug text-[#E2E8F0]"
        style={{
          fontSize: layout.bilingualSize === "md" ? "0.72em" : "0.58em",
          backgroundColor: bgRgba,
          textShadow,
        }}
      >
        {activeCue.translation.trim()}
      </span>
    ) : null;

  const baseTypographyStyle = {
    fontFamily: layout.cssFontFamily,
    fontSize: responsiveFontSize,
    letterSpacing: layout.cssLetterSpacing,
    fontStyle: layout.italic ? ("italic" as const) : ("normal" as const),
  };

  // Kinetic Karaoke Fill layout (playback-time-derived sweep per timed word)
  if (layout.kineticPreset === "karaoke-fill" && useWordTiming) {
    return (
      <div
        data-testid="editor-caption-overlay"
        data-preset={layout.preset}
        data-kinetic="karaoke-fill"
        data-vertical-position={String(layout.bottomPercent)}
        data-timing-mode="word"
        style={containerStyle}
        className={`pointer-events-none absolute inset-x-[3%] z-20 flex ${wrapperJustify}`}
      >
        <p
          style={{
            ...baseTypographyStyle,
            maxWidth: `${layout.maxWidthPercent}%`,
            backgroundColor: bgRgba,
          }}
          className={`flex flex-wrap items-center gap-x-[.24em] gap-y-[.10em] rounded-[.36em] px-[.28em] py-[.14em] font-extrabold leading-[1.15] ${
            isLeft ? "justify-start text-left" : "justify-center text-center"
          }`}
        >
          {activeCue.words.map((word) => {
            const wDur = Math.max(1, word.end_ms - word.start_ms);
            const pct =
              currentTimeMs <= word.start_ms
                ? 0
                : currentTimeMs >= word.end_ms
                  ? 100
                  : Math.round(((currentTimeMs - word.start_ms) / wDur) * 100);
            const isActive = activeWord?.id === word.id;
            return (
              <span
                key={word.id}
                data-active-word={isActive ? "true" : "false"}
                style={{
                  backgroundImage: `linear-gradient(90deg, ${layout.activeWordColor} ${pct}%, ${layout.textColor} ${pct}%)`,
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                  textShadow: pct === 0 ? textShadow : undefined,
                }}
                className="inline-block max-w-full break-words motion-reduce:transition-none"
              >
                {applyCaptionCasing(word.text, layout.casing)}
                {activeCue.wordEffects?.[word.id]?.effect === "emoji" &&
                activeCue.wordEffects[word.id].emoji
                  ? ` ${activeCue.wordEffects[word.id].emoji}`
                  : ""}
              </span>
            );
          })}
        </p>
        {bilingualLine}
      </div>
    );
  }

  // Typewriter progressive word reveal layout
  if (layout.kineticPreset === "typewriter" && useWordTiming) {
    const visibleWords = activeCue.words.filter(
      (w, idx) => idx === 0 || currentTimeMs >= w.start_ms
    );
    return (
      <div
        data-testid="editor-caption-overlay"
        data-preset={layout.preset}
        data-kinetic="typewriter"
        data-vertical-position={String(layout.bottomPercent)}
        data-timing-mode="word"
        style={containerStyle}
        className={`pointer-events-none absolute inset-x-[3%] z-20 flex flex-col items-center ${wrapperJustify}`}
      >
        <p
          style={{
            ...baseTypographyStyle,
            maxWidth: `${layout.maxWidthPercent}%`,
            backgroundColor: bgRgba,
            color: layout.textColor,
            textShadow,
          }}
          className={`flex flex-wrap items-center gap-x-[.24em] gap-y-[.10em] rounded-[.36em] px-[.28em] py-[.14em] font-extrabold leading-[1.15] ${
            isLeft ? "justify-start text-left" : "justify-center text-center"
          }`}
        >
          {visibleWords.map((word) => {
            const fx = activeCue.wordEffects?.[word.id];
            return (
              <span
                key={word.id}
                style={{
                  color:
                    fx?.effect === "accent"
                      ? layout.activeWordColor
                      : layout.textColor,
                }}
                className={`inline-block max-w-full break-words ${
                  fx?.effect === "pop" ? "scale-[1.12] font-black" : ""
                }`}
              >
                {applyCaptionCasing(word.text, layout.casing)}
                {fx?.effect === "emoji" && fx.emoji ? ` ${fx.emoji}` : ""}
              </span>
            );
          })}
        </p>
        {bilingualLine}
      </div>
    );
  }

  // Pill word-highlight layout
  if (layout.preset === "word-highlight" || layout.emphasisMode === "pill") {
    return (
      <div
        data-testid="editor-caption-overlay"
        data-preset={layout.preset}
        data-kinetic={layout.kineticPreset}
        data-emphasis={layout.emphasisMode}
        data-alignment={layout.alignment}
        data-accent={layout.accent}
        data-font-family={layout.fontFamily}
        data-font-size={layout.fontSize}
        data-vertical-position={String(layout.bottomPercent)}
        data-timing-mode={useWordTiming ? "word" : "cue"}
        style={containerStyle}
        className={`pointer-events-none absolute inset-x-[3%] z-20 flex flex-col items-center overflow-hidden ${wrapperJustify}`}
      >
        <p
          style={{
            ...baseTypographyStyle,
            ...slideWrapStyle,
            maxWidth: `${layout.maxWidthPercent}%`,
          }}
          className={`flex flex-wrap items-center gap-x-[.24em] gap-y-[.10em] font-extrabold leading-[1.15] ${
            isLeft ? "justify-start text-left" : "justify-center text-center"
          }`}
        >
          {useWordTiming ? (
            activeCue.words.map((word) => {
              const isActive = activeWord?.id === word.id;
              const isPast = currentTimeMs >= word.end_ms;
              const fx = activeCue.wordEffects?.[word.id];
              return (
                <span
                  key={word.id}
                  data-active-word={isActive ? "true" : "false"}
                  style={
                    isActive
                      ? {
                          backgroundColor: highlightBgRgba,
                          color: layout.pillActiveTextColor,
                          boxShadow: `0 .18em .6em ${hexToRgba(layout.highlightBgColor, 0.35)}`,
                        }
                      : {
                          backgroundColor: isPast ? bgRgba : bgDimRgba,
                          color:
                            fx?.effect === "accent"
                              ? layout.activeWordColor
                              : layout.textColor,
                          opacity: isPast ? 1 : 0.78,
                          textShadow,
                        }
                  }
                  className={`inline-block max-w-full break-words rounded-[.32em] px-[.13em] py-[.035em] transition-all duration-100 ${
                    fx?.effect === "pop"
                      ? "scale-[1.12] font-black"
                      : isActive
                        ? "scale-[1.04]"
                        : ""
                  }`}
                >
                  {applyCaptionCasing(word.text, layout.casing)}
                  {fx?.effect === "emoji" && fx.emoji ? ` ${fx.emoji}` : ""}
                </span>
              );
            })
          ) : (
            <span
              data-cue-highlight="true"
              style={{
                backgroundColor:
                  layout.emphasisMode === "cue" ? bgRgba : highlightBgRgba,
                color:
                  layout.emphasisMode === "cue"
                    ? layout.textColor
                    : layout.pillActiveTextColor,
                textShadow:
                  layout.emphasisMode === "cue" ? textShadow : undefined,
              }}
              className="inline-block max-w-full break-words rounded-[.32em] px-[.32em] py-[.12em]"
            >
              {applyCaptionCasing(activeCue.text, layout.casing)}
            </span>
          )}
        </p>
        {bilingualLine}
      </div>
    );
  }

  // Boxed plate layout (Broadcast, Underline, High Contrast, Editorial, Lower Third)
  if (layout.preset === "boxed") {
    return (
      <div
        data-testid="editor-caption-overlay"
        data-preset="boxed"
        data-emphasis={layout.emphasisMode}
        data-alignment={layout.alignment}
        data-accent={layout.accent}
        data-font-family={layout.fontFamily}
        data-font-size={layout.fontSize}
        data-vertical-position={String(layout.bottomPercent)}
        data-timing-mode={useWordTiming ? "word" : "cue"}
        style={containerStyle}
        className={`pointer-events-none absolute inset-x-[3%] z-20 flex ${wrapperJustify}`}
      >
        <div
          style={{
            maxWidth: `${layout.maxWidthPercent}%`,
            backgroundColor: bgRgba,
          }}
          className={`rounded-[.32em] px-[1.7cqw] py-[.9cqw] ${textAlignClass} ${
            layout.backgroundEnabled
              ? "border border-ink/12 shadow-[0_10px_28px_rgba(0,0,0,0.55)]"
              : ""
          } ${isLeft ? "border-l-2 border-l-accent" : ""}`}
        >
          <p
            style={{
              ...baseTypographyStyle,
              textShadow,
            }}
            className="min-w-0 break-words font-bold leading-[1.19]"
          >
            {useWordTiming ? (
              activeCue.words.map((word, index) => {
                const isActive = activeWord?.id === word.id;
                const isPast = currentTimeMs >= word.end_ms;
                const isUnderline = layout.emphasisMode === "underline";
                const isScale = layout.emphasisMode === "scale";
                return (
                  <span
                    key={word.id}
                    data-active-word={isActive ? "true" : "false"}
                    style={{
                      color: isActive
                        ? layout.activeWordColor
                        : layout.textColor,
                      textDecorationColor:
                        isActive && isUnderline
                          ? layout.activeWordColor
                          : undefined,
                      opacity: isActive || isPast ? 1 : 0.75,
                    }}
                    className={`inline-block max-w-full break-words transition-all duration-100 ${
                      index < activeCue.words.length - 1 ? "mr-[0.28em]" : ""
                    } ${
                      isActive && isUnderline
                        ? "underline decoration-[.08em] underline-offset-[.16em]"
                        : ""
                    } ${isActive && isScale ? "scale-[1.08]" : ""}`}
                  >
                    {applyCaptionCasing(word.text, layout.casing)}
                  </span>
                );
              })
            ) : (
              <span
                data-cue-highlight="true"
                style={{
                  color:
                    layout.emphasisMode === "cue"
                      ? layout.textColor
                      : layout.activeWordColor,
                }}
              >
                {applyCaptionCasing(activeCue.text, layout.casing)}
              </span>
            )}
          </p>
        </div>
      </div>
    );
  }

  // Floating clean layout (Minimal, Clean, Creator Pop, Poster Cutout, Documentary)
  return (
    <div
      data-testid="editor-caption-overlay"
      data-preset="clean"
      data-emphasis={layout.emphasisMode}
      data-alignment={layout.alignment}
      data-accent={layout.accent}
      data-font-family={layout.fontFamily}
      data-font-size={layout.fontSize}
      data-vertical-position={String(layout.bottomPercent)}
      data-timing-mode={useWordTiming ? "word" : "cue"}
      style={containerStyle}
      className={`pointer-events-none absolute inset-x-[3%] z-20 flex ${wrapperJustify}`}
    >
      <p
        style={{
          ...baseTypographyStyle,
          maxWidth: `${layout.maxWidthPercent}%`,
          textShadow,
          backgroundColor: layout.backgroundEnabled ? bgRgba : undefined,
        }}
        className={`min-w-0 break-words font-bold leading-[1.19] ${textAlignClass} ${
          layout.backgroundEnabled ? "rounded-[.32em] px-[.28em] py-[.12em]" : ""
        }`}
      >
        {useWordTiming ? (
          activeCue.words.map((word, index) => {
            const isActive = activeWord?.id === word.id;
            const isPast = currentTimeMs >= word.end_ms;
            const isUnderline = layout.emphasisMode === "underline";
            const isScale = layout.emphasisMode === "scale";
            return (
              <span
                key={word.id}
                data-active-word={isActive ? "true" : "false"}
                style={{
                  color: isActive ? layout.activeWordColor : layout.textColor,
                  textDecorationColor:
                    isActive && isUnderline
                      ? layout.activeWordColor
                      : undefined,
                  opacity: isActive || isPast ? 1 : 0.82,
                }}
                className={`inline-block max-w-full break-words transition-all duration-100 ${
                  index < activeCue.words.length - 1 ? "mr-[0.28em]" : ""
                } ${
                  isActive && isUnderline
                    ? "underline decoration-[.08em] underline-offset-[.16em]"
                    : ""
                } ${
                  isActive && isScale
                    ? "scale-[1.1]"
                    : isActive
                      ? "scale-[1.03]"
                      : ""
                }`}
              >
                {applyCaptionCasing(word.text, layout.casing)}
              </span>
            );
          })
        ) : (
          <span
            data-cue-highlight="true"
            style={{
              color:
                layout.emphasisMode === "cue"
                  ? layout.textColor
                  : layout.activeWordColor,
            }}
          >
            {applyCaptionCasing(activeCue.text, layout.casing)}
          </span>
        )}
      </p>
    </div>
  );
}
