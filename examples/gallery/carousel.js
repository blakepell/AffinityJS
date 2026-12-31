import { App } from '/src/affinity.js';

class CarouselApp extends App {
    Rotate = false;
    Seconds = 5;

    Expand() {
        App.GetInstance(this.Element.querySelector('carousel-control')).Show();
    }
}

new CarouselApp().Mount('#app');
