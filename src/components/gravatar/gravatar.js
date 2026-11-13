import { Component, Event } from '../../core.js';
import { installStyles } from '../shared/styles.js';

const encoder = new TextEncoder();

/** The SHA-256 hex digest Gravatar uses to identify an address: trimmed and lower-cased first. */
export async function gravatarHash(email) {
    const normalized = String(email ?? '').trim().toLowerCase();
    if (!normalized || !globalThis.crypto?.subtle) return '';
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(normalized)));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * The Gravatar avatar for an email address.
 *
 *     <gravatar-image email="{{User.Email}}" size="64"></gravatar-image>
 *
 * - `Email` is hashed in the browser (SHA-256, via Web Crypto); the address itself is never sent.
 *   Web Crypto needs a secure context (https or localhost); elsewhere the `Fallback` is shown.
 * - `Size` is the width and height in CSS pixels. The image is requested at twice that for sharp
 *   high-density screens.
 * - `Fallback` is what Gravatar draws for an address with no picture: `mp`, `identicon`,
 *   `monsterid`, `wumpa`, `retro`, `robohash`, `blank`, or `404` to show an initial instead.
 * - `Rating` limits content: `g`, `pg`, `r` or `x`.
 * - `Rounded` makes the image a circle.
 * - `ShowDetails` (off by default) shows `Name` and the email next to the avatar, for a card or a list.
 *   `DetailsPosition` is `right` (the default) or `below`.
 * - Markup between the tags (a link, a line of text) is shown under the email, in the email's colour.
 *   Nothing is shown when there is none.
 * - `Alt` is the accessible name; it defaults to "Avatar for <email>".
 * - `Loaded` and `Failed` are raised when the image arrives or cannot be loaded.
 */
export class Gravatar extends Component {
    static Inputs = {
        Email: { Type: String },
        Size: { Type: Number, Validate: value => Number.isInteger(value) && value >= 1 && value <= 1024 },
        Fallback: { Type: String },
        Rating: { Type: String, Validate: value => ['g', 'pg', 'r', 'x'].includes(value) },
        Rounded: { Type: Boolean },
        Name: { Type: String },
        ShowDetails: { Type: Boolean },
        DetailsPosition: { Type: String, Validate: value => ['right', 'below'].includes(value) },
        Alt: { Type: String }
    };

    Size = 80;
    Fallback = 'identicon';
    Rating = 'g';
    Rounded = true;
    /** The person's name, shown above the email when `ShowDetails` is on. */
    Name = '';
    /** Show the name and email beside the avatar. */
    ShowDetails = false;
    /** Where the details go: `right` of the avatar or `below` it. */
    DetailsPosition = 'right';
    Alt = '';
    /** Raised with `{ Url }` when the image has loaded. */
    Loaded = new Event();
    /** Raised with `{ Url }` when the image could not be loaded. */
    Failed = new Event();

    Hash = '';
    Broken = false;
    #email = '';
    #version = 0;

    Template = `
        <span class="afx-gravatar-wrap {{ShowDetails && DetailsPosition === 'below' ? 'afx-gravatar-below' : ''}}">
            <span class="afx-gravatar {{Rounded ? 'afx-gravatar-round' : ''}}" style="width: {{Size}}px; height: {{Size}}px; font-size: {{Size / 2.5}}px">
                <img x-if="Src" src="{{Src}}" width="{{Size}}" height="{{Size}}" alt="{{AltText}}" loading="lazy" decoding="async"
                    @load="_Load()" @error="_Error()">
                <span class="afx-gravatar-initial" x-if="!Src" role="img" aria-label="{{AltText}}">{{Initial}}</span>
            </span>
            <span class="afx-gravatar-details" x-if="ShowDetails && (Name || Email)">
                <span class="afx-gravatar-name" x-if="Name">{{Name}}</span>
                <span class="afx-gravatar-email" x-if="Email">{{Email}}</span>
                <span class="afx-gravatar-extra"><slot></slot></span>
            </span>
        </span>`;

    get Email() { return this.#email; }
    set Email(value) {
        value = value == null ? '' : String(value);
        if (value === this.#email) return;
        this.#email = value;
        this.Broken = false;
        this.#Rehash();
    }

    /** The image address, or '' while the hash is pending or when only the initial can be shown. */
    get Src() {
        if (!this.Hash || this.Broken) return '';
        const query = new URLSearchParams({ s: String(this.Size * 2), d: this.Fallback, r: this.Rating });
        return `https://gravatar.com/avatar/${this.Hash}?${query}`;
    }

    get AltText() { return this.Alt || (this.Email ? `Avatar for ${this.Email}` : 'Avatar'); }
    get Initial() { return (this.Email.trim()[0] ?? '?').toUpperCase(); }

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            installStyles(this.Element.ownerDocument);
            this.#Rehash();
        });
    }

    async #Rehash() {
        if (!this.Element) return;
        const version = ++this.#version;
        const hash = await gravatarHash(this.#email);
        // A newer address, or disposal, supersedes this answer.
        if (version === this.#version && this.Element) this.Hash = hash;
    }

    _Load() { this.Loaded.Raise(this, { Url: this.Src }); }
    _Error() {
        const url = this.Src;
        this.Broken = true;
        this.Failed.Raise(this, { Url: url });
    }
}
