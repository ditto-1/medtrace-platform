import { BrandMark } from './BrandMark';

interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({
  message = 'Initializing verification portal',
}: LoadingScreenProps) {
  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#080D18] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-sm text-center space-y-6">
        <div className="flex flex-col items-center gap-3.5">
          <BrandMark size={48} />
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              MedTrace
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Pharmaceutical Supply Chain Verification Portal
            </p>
          </div>
        </div>

        <div className="space-y-2.5 pt-2">
          <div className="h-1 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full w-full bg-blue-700 dark:bg-blue-500 rounded-full animate-medtrace-load" />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{message}</p>
        </div>
      </div>
    </div>
  );
}
