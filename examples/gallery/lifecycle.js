import { App } from '/src/affinity.js';

class LifecycleApp extends App {
    Status = 'Not mounted';
    Ticks = 0;
    ErrorMessage = '';

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            this.Status = 'OnLoaded fired';
            const timer = setInterval(() => this.Ticks++, 1000);
            this.RegisterCleanup(() => clearInterval(timer));
        });
        this.OnError.Subscribe((sender, args) => {
            this.ErrorMessage = args.Phase + ': ' + args.Error.message;
        });
    }
    Fail() { throw new Error('Synchronous example'); }
    async FailAsync() { await Promise.resolve(); throw new Error('Async example'); }
    Stop() {
        this.Status = 'Disposed: resources released';
        this.Flush();
        this.Dispose();
    }
}
new LifecycleApp().Mount('#app');

