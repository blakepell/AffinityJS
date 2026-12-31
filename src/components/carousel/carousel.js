import { Component } from '../../core.js';
import { installStyles } from '../shared/styles.js';

const icon = path => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** Each direct child element is a slide. Show() opens the same slides in a modal dialog. */
export class Carousel extends Component {
    static Inputs = {
        Overlay: { Type: Boolean },
        AutoRotate: { Type: Boolean },
        Interval: { Type: Number },
        AriaLabel: { Type: String }
    };

    AriaLabel = 'Slides';
    #overlay = false;
    #autoRotate = false;
    #interval = 5000;
    #timer;
    #dialog;
    #stage;
    #slides = [];
    #index = 0;

    get Overlay() { return this.#overlay; }
    set Overlay(value) {
        if (this.#overlay === value) return;
        this.#overlay = value;
        this.#schedule();
    }

    get AutoRotate() { return this.#autoRotate; }
    set AutoRotate(value) {
        if (this.#autoRotate === value) return;
        this.#autoRotate = value;
        this.#schedule();
    }

    /** Milliseconds between advances. Non-positive values suspend rotation. */
    get Interval() { return this.#interval; }
    set Interval(value) {
        if (this.#interval === value) return;
        this.#interval = value;
        this.#schedule();
    }

    get IsOpen() { return !!this.#dialog?.open; }
    get SelectedIndex() { return this.#index; }
    get Count() { return this.#slides.length; }
    get Positions() { return this.#slides.map((_, index) => index); }

    Template = `<dialog class="afx-carousel-dialog" aria-label="{{AriaLabel}}" @click="_Backdrop($event)" @close="_Restore()"></dialog>
    <div class="afx-carousel" role="region" aria-roledescription="carousel" aria-label="{{AriaLabel}}" hidden="{{Overlay && !IsOpen}}" @keydown="_Key($event)">
        <div class="afx-carousel-slides"><slot></slot></div>
        <button type="button" class="afx-carousel-close" aria-label="Close carousel" hidden="{{!IsOpen}}" @click="Hide()">${icon('M6 6l12 12M18 6L6 18')}</button>
        <button type="button" class="afx-carousel-prev" aria-label="Previous slide" hidden="{{Count < 2}}" @click="Previous()">${icon('M15 5l-7 7 7 7')}</button>
        <button type="button" class="afx-carousel-next" aria-label="Next slide" hidden="{{Count < 2}}" @click="Next()">${icon('M9 5l7 7-7 7')}</button>
        <div class="afx-carousel-dots" hidden="{{!Count}}">
            <button type="button" class="afx-carousel-dot" x-for="i of Positions" aria-label="{{'Show slide ' + (i + 1) + ' of ' + Count}}" aria-current="{{i === SelectedIndex ? 'true' : null}}" @click="Select(i)"></button>
        </div>
    </div>`;

    constructor() {
        super();
        this.OnLoaded.Subscribe(() => {
            const document = this.Element.ownerDocument;
            installStyles(document);
            this.#dialog = this.Element.querySelector('.afx-carousel-dialog');
            this.#stage = this.Element.querySelector('.afx-carousel');
            const container = this.#stage.querySelector('.afx-carousel-slides');
            const sync = () => {
                const current = this.#slides[this.#index];
                this.#slides = [...container.children];
                const index = this.#slides.indexOf(current);
                this.#index = index >= 0 ? index : Math.max(0, Math.min(this.#index, this.#slides.length - 1));
                this.#render();
            };
            const observer = new document.defaultView.MutationObserver(sync);
            observer.observe(container, { childList: true });
            this.RegisterCleanup(() => {
                observer.disconnect();
                clearTimeout(this.#timer);
                if (this.IsOpen) this.#dialog.close();
                this.#dialog = null;
            });
            sync();
            this.Flush();
        });
    }

    Select(index) {
        if (!Number.isInteger(index) || !this.#slides[index]) return;
        this.#index = index;
        this.#render();
    }

    Previous() { this.Select(this.#index === 0 ? this.#slides.length - 1 : this.#index - 1); }
    Next() { this.Select((this.#index + 1) % this.#slides.length); }

    #render() {
        this.#slides.forEach((slide, index) => { slide.hidden = index !== this.#index; });
        this.Invalidate();
        this.#schedule();
    }

    #schedule() {
        clearTimeout(this.#timer);
        if (!this.#dialog || !this.AutoRotate || (this.Overlay && !this.IsOpen) || this.#slides.length < 2) return;
        if (Number.isFinite(this.Interval) && this.Interval > 0) {
            this.#timer = setTimeout(() => this.Next(), this.Interval);
        }
    }

    // Move the live stage so slide content and selection survive opening and closing.
    Show() {
        if (!this.#dialog || this.IsOpen) return;
        this.#dialog.append(this.#stage);
        this.#dialog.showModal();
        this.Invalidate();
        this.Flush();
        this.#stage.querySelector('.afx-carousel-close').focus();
        this.#schedule();
    }

    Hide() {
        if (!this.IsOpen) return;
        this.#dialog.close();
        this._Restore();
    }

    _Restore() {
        if (!this.#dialog || this.IsOpen || this.#stage.parentNode !== this.#dialog) return;
        this.#dialog.after(this.#stage);
        this.Invalidate();
        this.#schedule();
    }

    _Backdrop(event) {
        if (event.target === this.#dialog) this.Hide();
    }

    _Key(event) {
        if (!event.target.matches('button') || event.target.closest('.afx-carousel-slides')) return;
        if (event.key === 'ArrowLeft') this.Previous();
        else if (event.key === 'ArrowRight') this.Next();
        else return;
        event.preventDefault();
    }
}
