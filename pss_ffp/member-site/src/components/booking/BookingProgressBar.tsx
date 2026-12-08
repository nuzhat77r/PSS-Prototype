import { Check } from "lucide-react";

const steps = ["FLIGHTS", "PASSENGERS", "SEATS", "ADD-ONS", "PAYMENT"];

interface BookingProgressBarProps {
  currentStep: number;
}

export function BookingProgressBar({ currentStep }: BookingProgressBarProps) {
  return (
    <div className="bg-primary text-primary-foreground">
      <div className="max-w-7xl mx-auto px-4 py-3">
        <div className="flex items-center justify-between text-xs font-medium">
          {steps.map((step, i) => (
            <div key={step} className="flex items-center gap-2">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold transition-colors ${
                  i < currentStep
                    ? "bg-accent text-accent-foreground"
                    : i === currentStep
                    ? "bg-accent text-accent-foreground"
                    : "bg-primary-foreground/20"
                }`}
              >
                {i < currentStep ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </div>
              <span
                className={`hidden sm:inline ${
                  i <= currentStep ? "text-accent" : "opacity-60"
                }`}
              >
                {step}
              </span>
              {i < steps.length - 1 && (
                <div
                  className={`hidden sm:block w-8 lg:w-16 h-px mx-1 ${
                    i < currentStep ? "bg-accent" : "bg-primary-foreground/20"
                  }`}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
