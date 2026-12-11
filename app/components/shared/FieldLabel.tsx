interface FieldLabelProps {
  title: string;
  htmlFor?: string;
  required?: boolean;
  className?: string;
}

export default function FieldLabel({
  className = "mb-2 block text-sm font-medium text-default",
  title,
  htmlFor,
  required = true,
}: FieldLabelProps) {
  return (
    <label htmlFor={htmlFor} className={className}>
      {title}
      {required && (
        <span className="ml-1 text-danger" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}
