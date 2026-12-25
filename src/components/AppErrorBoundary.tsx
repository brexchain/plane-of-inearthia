import { Component, type ErrorInfo, type ReactNode } from 'react';
interface State { error: Error | null }
/** `label` set = small inline fallback for one panel; unset = full-screen fallback for the app. */
export class AppErrorBoundary extends Component<{ children: ReactNode; label?: string }, State> {
  override state: State = { error: null };
  static getDerivedStateFromError(error: Error): State { return { error }; }
  override componentDidCatch(error: Error, info: ErrorInfo): void { console.error('UI error', error, info.componentStack); }
  override render(): ReactNode {
    const { error } = this.state; if (!error) return this.props.children;
    if (this.props.label) return <div role="alert" className="rounded-xl border border-red-400/30 bg-slate-950/90 p-3 text-[12px] text-red-200">{this.props.label} failed to load. <button type="button" className="min-h-8 underline" onClick={() => this.setState({ error: null })}>Retry</button></div>;
    return (
      <div role="alert" className="fixed inset-0 z-[100] grid place-items-center bg-slate-950 p-6 text-center">
        <div className="max-w-sm space-y-3"><h1 className="text-lg font-semibold">The explorer stopped</h1><p className="text-[13px] text-slate-300">{/webgl/i.test(error.message) ? 'This browser could not create a WebGL view. Turn on hardware acceleration or try another browser.' : error.message}</p>
          <button type="button" onClick={() => location.reload()} className="h-11 rounded-xl bg-sky-500 px-5 text-sm font-semibold text-slate-950">Reload</button></div>
      </div>
    );
  }
}
