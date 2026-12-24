interface WizardStepsProps {
  currentStep: number;
  steps: string[];
}

export function WizardSteps({ currentStep, steps }: WizardStepsProps) {
  return (
    <div className="flex items-center justify-center gap-6 mb-12">
      {steps.map((step, index) => {
        const stepNumber = index + 1;
        const isActive = currentStep === stepNumber;
        const isCompleted = currentStep > stepNumber;

        return (
          <div
            key={stepNumber}
            className={`
              flex items-center gap-4 px-6 py-3 rounded-full border-2 transition-all
              ${isActive 
                ? 'border-primary bg-primary/10' 
                : isCompleted
                ? 'border-primary/50 bg-primary/5'
                : 'border-primary/20'
              }
            `}
            data-testid={`wizard-step-${stepNumber}`}
          >
            <div
              className={`
                w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2
                ${isActive || isCompleted
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'border-primary/30 text-primary/60'
                }
              `}
            >
              {isCompleted ? <i className="fas fa-check text-xs"></i> : stepNumber}
            </div>
            <span className={`font-medium ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>
              {step}
            </span>
          </div>
        );
      })}
    </div>
  );
}
