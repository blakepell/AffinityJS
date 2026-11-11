/** C#-style event. Subscribe returns a deterministic unsubscribe function. */
export class Event {
    #handlers = new Set();
    #report;

    get Count() { return this.#handlers.size; }

    Subscribe(handler) {
        if (typeof handler !== "function") throw new TypeError("An event handler must be a function.");
        this.#handlers.add(handler);
        return () => this.Unsubscribe(handler);
    }

    Unsubscribe(handler) { this.#handlers.delete(handler); }
    Clear() { this.#handlers.clear(); }

    /** Used by the owning app to route synchronous and asynchronous errors. */
    SetErrorHandler(report) { this.#report = report; }

    Raise(sender, args = {}) {
        const fail = error => {
            try { (this.#report ?? console.error)(error); }
            catch (reportError) { console.error(reportError); }
        };
        for (const handler of [...this.#handlers]) {
            try { Promise.resolve(handler(sender, args)).catch(fail); }
            catch (error) { fail(error); }
        }
    }
}
