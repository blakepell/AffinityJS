import { App } from '/src/affinity.js';

class SettingsApp extends App {
    Dark = false;
    TextSize = 'Medium';
    Email = 'ada@example.com';
    ShowFooter = true;
    NotificationsOpen = false;
    EmailAlerts = true;
    Banners = false;
    Quiet = false;
    QuietFrom = '22:00';
    Location = true;
    Apps = ['Maps', 'Weather', 'Camera'];
    LastEvent = '';

    get EnabledCount() { return [this.EmailAlerts, this.Banners, this.Quiet].filter(Boolean).length; }

    Reset() { this.Dark = false; this.TextSize = 'Medium'; this.ShowFooter = true; this.LastEvent = 'Reset'; }
    Log(text) { this.LastEvent = text; }

    // Expanding can veto a change. Set $args.Cancel before returning (an async handler is too late).
    Refuse(args) {
        args.Cancel = true;
        this.LastEvent = 'Calendar sync refused to ' + (args.Value ? 'open' : 'close');
    }
}

new SettingsApp().Mount('#app');
