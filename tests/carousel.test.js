import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { App, Carousel } from '../src/affinity.js';

test('overlay-only screenshots and indicators follow changes to the slides', async t => {
    const window = new Window();
    const document = globalThis.document = window.document;
    const app = new App();
    t.after(() => {
        app.Dispose();
        window.close();
        delete globalThis.document;
    });
    document.body.innerHTML = '<carousel-control overlay><img alt="One"><img alt="Two"></carousel-control>';
    app.Mount(document.body);
    const carousel = App.GetInstance(document.querySelector('carousel-control'));
    assert.ok(carousel instanceof Carousel);
    assert.equal(carousel.AutoRotate, false);
    const stage = document.querySelector('.afx-carousel');
    assert.ok(stage.hidden);
    carousel.Show();
    assert.equal(stage.hidden, false);
    assert.ok(carousel.IsOpen);
    carousel.Next();
    assert.equal(stage.querySelector('img:not([hidden])').alt, 'Two');
    stage.querySelector('img').remove();
    await window.happyDOM.waitUntilComplete();
    assert.equal(carousel.SelectedIndex, 0);
    assert.equal(stage.querySelectorAll('.afx-carousel-dot').length, 1);
    assert.ok(stage.querySelector('.afx-carousel-next').hidden);
    carousel.Hide();
    carousel.Flush();
    assert.ok(stage.hidden);
    assert.equal(carousel.IsOpen, false);
});
