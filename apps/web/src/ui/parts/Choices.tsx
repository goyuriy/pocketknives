/** One of a few: a row of buttons, one pressed. */
export const Choices = <T,>({
  name,
  options,
  chosen,
  onChoose,
}: {
  name: string;
  options: readonly { readonly value: T; readonly label: string; readonly about?: string }[];
  chosen: T;
  onChoose: (value: T) => void;
}) => (
  <fieldset className="choices">
    <legend>{name}</legend>
    <div className="choices-row" role="radiogroup" aria-label={name}>
      {options.map(({ value, label, about }) => (
        <button key={label} type="button" role="radio" aria-checked={value === chosen} onClick={() => onChoose(value)}>
          {label}
          {about && <small>{about}</small>}
        </button>
      ))}
    </div>
  </fieldset>
);
