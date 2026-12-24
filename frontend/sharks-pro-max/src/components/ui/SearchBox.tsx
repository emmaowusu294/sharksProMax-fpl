import { forwardRef, useRef } from "react";
import styles from "./searchBox.module.css";

interface SearchBoxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "type" | "value"> {
  value: string;
  onChange: (text: string) => void;
}

// A search field with our own button to clear it. Every browser draws a
// different one, so theirs is hidden.
const SearchBox = forwardRef<HTMLInputElement, SearchBoxProps>(function SearchBox(
  { value, onChange, className = "", ...rest },
  outside,
) {
  const input = useRef<HTMLInputElement | null>(null);

  return (
    <div className={`${styles.box} ${className}`}>
      <input
        {...rest}
        ref={(element) => {
          input.current = element;
          if (typeof outside === "function") outside(element);
          else if (outside) outside.current = element;
        }}
        type="search"
        className="field"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange("");
            // So you can type the next word right away.
            input.current?.focus();
          }}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <circle cx="12" cy="12" r="11" />
            <path d="m8.5 8.5 7 7M15.5 8.5l-7 7" />
          </svg>
        </button>
      )}
    </div>
  );
});

export default SearchBox;
