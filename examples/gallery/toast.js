import { App, toast } from '/src/affinity.js';

// Toasts sit in the corners of the window they are shown in. The studio runs this example
// inside a frame, so show them in the whole browser window instead, as a web app would see them.
// An ordinary page does not need this line.
if (window.top !== window) {
    try { toast.document = window.top.document; } catch { /* a cross-origin frame keeps its own toasts */ }
    // Take them away again when this frame is reloaded or replaced.
    addEventListener('pagehide', () => toast.dispose());
}

class ToastApp extends App {
    Message = 'Your changes were saved.';
    Title = 'Saved';
    Severity = 'success';
    Duration = 0;
    Position = 'top-right';
    Active = 0;
    LastReason = '';
    #last = null;

    // The one-line forms: message first, optional title second.
    Info() { this.#track(toast.info('This is a test')); }
    Success() { this.#track(toast.success('Your changes were saved.', 'Saved', 4000)); }
    Warning() { this.#track(toast.warning('Reconnecting to the server…', 'Connection unstable', 6000)); }
    Error() { this.#track(toast.error('Object reference not set to an instance of an object.', 'NullException')); }

    // The full form, driven by the fields above.
    Show() {
        this.#track(toast.show(this.Message, this.Title || null, this.Severity, this.Duration ?? 0, this.Position));
    }

    Corners() {
        for (const [position, severity] of [['top-left', 'info'], ['top-right', 'success'], ['bottom-left', 'warning'], ['bottom-right', 'error']]) {
            this.#track(toast.show(('aeiou'.includes(severity[0]) ? 'An ' : 'A ') + severity + ' toast in the ' + position.replace('-', ' ') + ' corner.', null, severity, 5000, position));
        }
    }

    DismissLast() { this.#last?.dismiss(); }
    DismissAll() { toast.dismissAll(); }

    #track(handle) {
        this.#last = handle;
        this.Active = toast.activeCount;
        handle.closed.then(reason => {
            this.LastReason = reason;
            this.Active = toast.activeCount;
        });
    }
}

const app = new ToastApp().Mount('#app');
app.RegisterCleanup(() => toast.dispose());
