interface ProgressBarProps {
  current: number;
  total: number;
  progress: number;
}

export function ProgressBar({ current, total, progress }: ProgressBarProps) {
  return (
    <div className="mb-8">
      <div className="flex justify-between mb-2">
        <span className="text-sm font-semibold text-default">
          Step {current} of {total}
        </span>
        <span className="text-sm font-semibold text-default">{Math.round(progress)}%</span>
      </div>
      <div className="w-full bg-line rounded-full h-3 overflow-hidden">
        <div
          className="bg-rahvana-primary h-full transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
