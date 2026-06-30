"use client";

import { useState } from "react";
import { Icon } from "./Icon";

const input =
  "w-full border-2 border-deep-ink bg-white px-4 py-2 pr-11 font-body-md text-body-md focus:border-pickle-volt focus:ring-0 rounded-none";

/** Masked password input with a show/hide ("view password") toggle. */
export function PasswordInput({
  value,
  onChange,
  placeholder,
  required,
  minLength,
  autoComplete,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? "text" : "password"}
        className={input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-on-surface-variant hover:text-court-green"
      >
        <Icon name={show ? "visibility_off" : "visibility"} />
      </button>
    </div>
  );
}
