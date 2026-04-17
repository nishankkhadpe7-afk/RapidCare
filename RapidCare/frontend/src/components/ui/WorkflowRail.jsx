export default function WorkflowRail({ steps }) {
  return (
    <div className="grid grid-cols-4 gap-3">
      {steps.map((step) => (
        <div
          key={step.id}
          className={`rounded-lg border px-3 py-3 text-center transition-all ${
            step.active
              ? "border-blue-400 bg-blue-100 text-blue-900 shadow-md"
              : step.completed
                ? "border-green-200 bg-green-50 text-green-900"
                : "border-slate-200 bg-slate-50 text-slate-600"
          }`}
          role="progressbar"
          aria-valuenow={step.completed ? 100 : step.active ? 50 : 0}
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div className="text-xs font-semibold uppercase tracking-wide">Step</div>
          <div className="mt-2 text-sm font-bold">{step.label}</div>
        </div>
      ))}
    </div>
  );
}
