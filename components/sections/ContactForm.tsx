"use client";

import { useId, useRef, useState, type ChangeEvent } from "react";

import { Button } from "@/components/ui/Button";
import {
  BUDGET_KEYS,
  FALLBACK_EMAIL,
  isValidEmail,
  sendBrief,
  type BudgetKey,
  type ContactBrief,
} from "@/lib/contact";
import { useLocale } from "@/lib/locale-context";

/**
 * The project brief, at −4,000m.
 *
 * No card and no panel: everything on this site is hairlines on flat bands, so
 * a bordered box floating on the abyss would be the one component that did not
 * belong to its own system. The fields are baseline rules in the dark.
 *
 * The light is the section's argument. Above, in the work band, the visitor
 * carries the lamp and sweeps it over evidence that stays dark. Here that
 * inverts — the form is the lit object, and it lights further as it is used:
 * a rule ignites left to right on focus, and burns steady once the field holds
 * something. All of it is CSS `:focus-within` and `:not(:placeholder-shown)`,
 * so it survives JavaScript being off and collapses to plain colour states
 * under `prefers-reduced-motion`.
 *
 * Light goes on the interactive parts only. Headings, labels and body copy
 * stay plain ink — neon type is the cheap version of this idea and would wreck
 * contrast at the exact moment someone is trying to write to you.
 */

/** The typed fields. Budget is a click, never validated, never required. */
type FieldName = "name" | "email" | "project";
type Status = "idle" | "sending" | "sent" | "error";

const EMPTY: ContactBrief = {
  name: "",
  email: "",
  project: "",
  budget: "",
};

/** All three typed fields are required — there are only three. */
const REQUIRED: readonly FieldName[] = ["name", "email", "project"];

interface FieldProps {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  error?: string;
  help?: string;
  optional?: string;
  multiline?: boolean;
  type?: string;
  autoComplete?: string;
  disabled?: boolean;
}

function Field({
  id,
  label,
  placeholder,
  value,
  onChange,
  onBlur,
  error,
  help,
  optional,
  multiline,
  type = "text",
  autoComplete,
  disabled,
}: FieldProps) {
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const describedBy =
    [help ? helpId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;

  const shared = {
    id,
    name: id,
    value,
    placeholder,
    disabled,
    autoComplete,
    "aria-describedby": describedBy,
    "aria-invalid": error ? (true as const) : undefined,
    className: `abyss-field__control${multiline ? " abyss-field__control--area" : ""}`,
    onBlur,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(event.target.value),
  };

  return (
    <div className="abyss-field" data-invalid={error ? "true" : undefined}>
      <label className="abyss-field__label" htmlFor={id}>
        {label}
        {optional && <span className="abyss-field__optional">{optional}</span>}
      </label>

      <div className="abyss-field__line">
        {multiline ? (
          <textarea {...shared} rows={4} />
        ) : (
          <input {...shared} type={type} />
        )}
      </div>

      {help && (
        <p className="abyss-field__help" id={helpId}>
          {help}
        </p>
      )}
      {error && (
        <p className="abyss-field__error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

interface BudgetProps {
  name: string;
  label: string;
  options: Record<BudgetKey, string>;
  value: BudgetKey | "";
  onChange: (value: BudgetKey | "") => void;
  disabled?: boolean;
}

/**
 * Budget as one click, never required: native radios drawn as hairline pills,
 * so the keyboard, screen readers and no-JS all work for free. A picked range
 * takes the same light as a focused field, and clicking it again clears it -
 * there is no "not sure" pill, so an accidental pick has to be undoable.
 */
function BudgetChoice({ name, label, options, value, onChange, disabled }: BudgetProps) {
  return (
    <fieldset className="abyss-field abyss-budget" disabled={disabled}>
      <legend className="abyss-field__label">{label}</legend>
      <div className="abyss-budget__options">
        {BUDGET_KEYS.map((key) => (
          <label key={key} className="abyss-budget__option">
            <input
              type="radio"
              name={name}
              value={key}
              checked={value === key}
              onChange={() => onChange(key)}
              // A click on the picked pill fires no change event; catch it to clear.
              onClick={() => {
                if (value === key) onChange("");
              }}
              className="abyss-budget__input"
            />
            <span className="abyss-budget__pill">{options[key]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ContactForm() {
  const { copy, locale } = useLocale();
  const uid = useId();
  const [brief, setBrief] = useState<ContactBrief>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [status, setStatus] = useState<Status>("idle");
  const honeypotRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);

  const fieldId = (name: FieldName) => `${uid}-${name}`;

  function validate(name: FieldName, value: string): string {
    const trimmed = value.trim();
    if (REQUIRED.includes(name) && !trimmed) return copy.contact.errorRequired;
    if (name === "email" && trimmed && !isValidEmail(trimmed)) {
      return copy.contact.errorEmail;
    }
    return "";
  }

  function update(name: FieldName, value: string) {
    setBrief((current) => ({ ...current, [name]: value }));
    // Clear an existing error as soon as it is fixed, but never introduce one
    // mid-keystroke — validating while someone types is nagging, not helping.
    if (errors[name] && !validate(name, value)) {
      setErrors((current) => ({ ...current, [name]: undefined }));
    }
  }

  function check(name: FieldName) {
    const message = validate(name, brief[name]);
    setErrors((current) => ({ ...current, [name]: message || undefined }));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;

    const found: Partial<Record<FieldName, string>> = {};
    for (const name of REQUIRED) {
      const message = validate(name, brief[name]);
      if (message) found[name] = message;
    }
    setErrors(found);

    if (Object.keys(found).length > 0) {
      // Send focus to the first field that needs attention rather than making
      // the visitor hunt for the red line.
      const first = REQUIRED.find((name) => found[name]);
      if (first) document.getElementById(fieldId(first))?.focus();
      return;
    }

    setStatus("sending");
    try {
      // The honeypot is filled only by something that cannot see. It goes to
      // the server as `_honey`, which reports success and sends nothing - a
      // bot that learns it failed just tries again.
      await sendBrief(brief, {
        honey: honeypotRef.current?.value ?? "",
        language: locale,
      });
      setStatus("sent");
      requestAnimationFrame(() => doneRef.current?.focus());
    } catch {
      setStatus("error");
    }
  }

  if (status === "sent") {
    return (
      <div className="abyss-done" role="status">
        <p
          className="font-display text-display-m font-bold"
          style={{ fontStretch: "112%" }}
          ref={doneRef}
          tabIndex={-1}
        >
          {copy.contact.successHeading}
        </p>
        <p className="mt-6 max-w-[46ch] text-lead opacity-70">
          {copy.contact.success}
        </p>
      </div>
    );
  }

  const sending = status === "sending";

  return (
    <form className="abyss-form" onSubmit={onSubmit} noValidate>
      <div className="abyss-form__pair">
        <Field
          id={fieldId("name")}
          label={copy.contact.fields.name.label}
          placeholder={copy.contact.fields.name.placeholder}
          value={brief.name}
          onChange={(value) => update("name", value)}
          onBlur={() => check("name")}
          error={errors.name}
          autoComplete="name"
          disabled={sending}
        />
        <Field
          id={fieldId("email")}
          label={copy.contact.fields.email.label}
          placeholder={copy.contact.fields.email.placeholder}
          value={brief.email}
          onChange={(value) => update("email", value)}
          onBlur={() => check("email")}
          error={errors.email}
          type="email"
          autoComplete="email"
          disabled={sending}
        />
      </div>

      <Field
        id={fieldId("project")}
        label={copy.contact.fields.project.label}
        placeholder={copy.contact.fields.project.placeholder}
        help={copy.contact.fields.project.help}
        value={brief.project}
        onChange={(value) => update("project", value)}
        onBlur={() => check("project")}
        error={errors.project}
        disabled={sending}
        multiline
      />

      <BudgetChoice
        name={`${uid}-budget`}
        label={copy.contact.fields.budget.label}
        options={copy.contact.fields.budget.options}
        value={brief.budget}
        onChange={(budget) => setBrief((current) => ({ ...current, budget }))}
        disabled={sending}
      />

      {/* Not display:none — some bots skip anything hidden that way. */}
      <div className="abyss-form__trap" aria-hidden="true">
        <label htmlFor={`${uid}-gotcha`}>Leave this field empty</label>
        <input id={`${uid}-gotcha`} name="_honey" type="text" tabIndex={-1} ref={honeypotRef} />
      </div>

      <div className="abyss-form__send">
        <Button
          type="submit"
          className="abyss-emitter"
          disabled={sending}
        >
          {sending ? copy.contact.submitting : copy.contact.submit}
        </Button>

        {status === "error" && (
          <p className="abyss-field__error" role="alert">
            {copy.contact.errorSubmit} {copy.contact.errorSubmitEmail}{" "}
            <a href={`mailto:${FALLBACK_EMAIL}`} className="underline underline-offset-4">
              {FALLBACK_EMAIL}
            </a>
            .
          </p>
        )}
      </div>
    </form>
  );
}
