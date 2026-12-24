# Графика WashTime

Встроенный ImageGen создал баннер и лист с автомобилями. Изображения для сайта сохранены в WebP. Из листа с прозрачным фоном экспортированы четыре отдельные карточки. Обработка для доставки в браузер выполнена через Sharp.

## Баннер

[public/assets/wash.webp](public/assets/wash.webp)

```text
Use case: ads-marketing. Asset type: ultra wide website hero banner photograph for a premium car wash booking app. Produce a photorealistic widescreen 3:1 landscape 2400x800 advertising photograph. No typography or UI.
A gleaming deep metallic graphite black modern German performance sports sedan, BMW M4 inspired, front three-quarter view pointing towards LEFT, getting blasted with high pressure water in a sumptuous dark midnight-blue car wash. The car is large on the RIGHT TWO THIRDS of frame, front grille begins at 45% of width. Bright crisp lit white angular LED headlights, glossy hood, wet windshield, part of front wheel and side, beading droplets and streaks of soap suds on the body. A diagonal stream of high-pressure white water sprays from the TOP RIGHT corner onto the hood, scattering spectacular white and blue mist with sharply frozen droplets. Electric blue strip lights in the dark wash bay and bright cool white overhead light reflections contour the curvy wet body. Premium editorial automotive product photo, high contrast, beautiful reflections, realistic water physics. 
Panoramic crop, car fills right side to edges. Critical elements, headlights, hood and spray are in the middle horizontal third of the image because site will crop top and bottom to 5:1. The entire LEFT 38 percent is deep dark navy atmospheric negative space with hardly visible wash bay and some blue mist, a smooth soft transition to car at right. NO text, no legible lettering anywhere, blank dark number plate, no people, no graphics, no borders, no icons or watermarks.
```

## Автомобили

[Седан](public/assets/car0.webp), [кроссовер](public/assets/car1.webp), [внедорожник](public/assets/car2.webp), [минивэн](public/assets/car3.webp).

```text
Use case: product-mockup. Asset type: a single automotive vehicle category sprite sheet with four beautifully rendered vehicles, on a transparent background. 3:2 landscape canvas containing an evenly distributed 2 by 2 grid. Each of four separate cars must be completely visible with generous clear margins. Each car is centered in its own quadrant, all four EXACTLY the same visual width, almost filling the width of their own quadrant. No overlap, NO frames, NO text, NO labels.
All four cars are the same metallic silver, dark charcoal tinted windows, polished detailed alloy wheels, black tires, premium photorealistic 3D automotive product renders, with natural soft subtle grounding contact shadows underneath the wheels, isolated on transparency. Consistent camera for all 4 vehicles: facing left, nearly side view with a slight front three quarter angle to see the front grilles and both wheels on one side, view at door handle level. 
TOP LEFT: flowing sporty low silver executive four door sedan like Audi A6.
TOP RIGHT: sporty silver compact urban crossover like Mazda CX-5, gently curving roofline.
BOTTOM LEFT: tall muscular large silver full-size boxy luxury off-road SUV like Land Cruiser with upright grille.
BOTTOM RIGHT: silver long passenger minivan like Mercedes V class, with short hood and long rear passenger cabin.
High resolution studio CGI. Soft daylight reflections, readable bright metal on upper and darker lower surfaces. No background, no platform, no decals, no text, no humans.
```

## Библиотеки

- Логотип WashTime и пиктограммы мойки, пылесоса и колеса нарисованы в SVG для проекта.
- [Lucide](public/assets/Lucide-LICENSE.txt) используется в локальном SVG-спрайте.
- [Manrope](public/assets/Manrope-LICENSE.txt) поставляется локально в формате WOFF2 из @fontsource-variable/manrope 5.3.2.
- [QR Code Generator](public/assets/qrcode.mjs) версии 2.0.4, Copyright (c) 2009 Kazuhiko Arase, MIT. См. [лицензию](public/assets/QR-LICENSE.txt).

