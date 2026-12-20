import * as React from "react";

/**
 * Renders a heading's text as individually animatable words (see `.split-word`
 * in globals.css). The words stay real text separated by real spaces, so the
 * heading's accessible name, wrapping, search and copy are unchanged; without
 * motion the markup renders exactly like plain text.
 */
export function SplitWords({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  return words.map((word, i) => (
    <React.Fragment key={i}>
      {i > 0 ? " " : null}
      <span className="split-word" style={{ "--w": i } as React.CSSProperties}>
        <span>{word}</span>
      </span>
    </React.Fragment>
  ));
}

/** Inline style for a CSS-only intro step that starts `ms` after load. */
export function introDelay(ms: number): React.CSSProperties {
  return { "--intro-delay": `${ms}ms` } as React.CSSProperties;
}
