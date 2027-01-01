import { Input } from "@base-ui/react/input";
import type { FocusEventHandler, KeyboardEventHandler } from "react";

type TextProps = {
  value: string;
  /** Gets the whole text after each change. */
  onValueChange: (value: string) => void;
  /** The name, when the control is not in a label, or when the label is not the right name. */
  "aria-label"?: string;
  /** The id of a text that describes the field, for example a hint under it. In a Field, it is added to the errors. */
  "aria-describedby"?: string;
  /** Layout classes, for example a width. */
  className?: string;
};

export type TextInputProps = TextProps & {
  /** "normal" (the default) is up to 26rem wide, "short" up to 7rem, "full" the full width. */
  width?: "normal" | "short" | "full";
  /** The input's blur, for example to write the text when the user leaves the field. */
  onBlur?: FocusEventHandler<HTMLInputElement>;
  /** The input's key down, for example to write the text on Enter. */
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  /** The input gets the focus when it first shows. A later render does not move the focus. */
  autoFocus?: boolean;
  /** The most characters that the field takes. Typing stops at it. */
  maxLength?: number;
};

/**
 * A boxed one-line text field, with Base UI Input inside: a 1px ink border
 * on the raised paper. Its role is textbox. In a Field, the field's errors
 * describe it.
 */
export function TextInput({
  value,
  onValueChange,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
  width = "normal",
  className,
  onBlur,
  onKeyDown,
  autoFocus,
  maxLength,
}: TextInputProps) {
  return (
    <Input
      type="text"
      maxLength={maxLength}
      value={value}
      onValueChange={(next) => onValueChange(next)}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      autoFocus={autoFocus}
      aria-label={ariaLabel}
      aria-describedby={describedBy}
      data-width={width}
      className={className ? `ui-input ${className}` : "ui-input"}
    />
  );
}

export type TextAreaProps = TextProps & {
  /** The height in lines. The user can make it taller. */
  rows?: number;
  /** The text area's blur, for example to write the text when the user leaves the field. */
  onBlur?: FocusEventHandler<HTMLTextAreaElement>;
};

/** A boxed text area of the full width, as TextInput. It stays a native textarea. */
export function TextArea({ value, onValueChange, "aria-label": ariaLabel, "aria-describedby": describedBy, rows = 4, className, onBlur }: TextAreaProps) {
  return (
    <textarea
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
      onBlur={onBlur}
      aria-label={ariaLabel}
      aria-describedby={describedBy}
      rows={rows}
      className={className ? `ui-textarea ${className}` : "ui-textarea"}
    />
  );
}
