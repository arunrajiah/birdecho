# BirdEcho Privacy Policy

Last updated: 17 December 2026

BirdEcho shows detections from a bird station you already run (BirdNET-Pi, BirdNET-Go, or BirdWeather). It has no accounts, no ads, and no analytics.

## What stays on your phone
- Station addresses, names and settings you enter.
- Your BirdWeather API token, kept in the device's secure storage.
- Favorites and a cache of recent detections.

None of this is sent to the developer.

## Who the app talks to
- **Your station.** BirdNET-Pi and BirdNET-Go are reached directly on your network. BirdWeather stations are reached through the BirdWeather API (app.birdweather.com), under BirdWeather's own privacy policy.
- **Wikipedia / Wikimedia** for species descriptions and photos.
- **Wildlife Network (wlnw.org)**, only when you open its screens or choose to register a device. Your IP address is used to estimate your area (about 100 km) to show nearby activity, and is not stored with your identity. A device you register sends the name and model you enter. If you ask to be emailed when a species arrives, your email address, the species and the town you type go to Wildlife Network, which stores the email encrypted, sends a confirmation first and deletes it when you unsubscribe ([wlnw.org privacy](https://wlnw.org/privacy#alerts)). When you use Collect detections for a Wildlife Network Base without internet, the Base's detections are kept in the app's own storage on your phone until they have been sent to Wildlife Network with that Base's key, then deleted from the phone.

## Bluetooth
BirdEcho uses Bluetooth only when you tap **Collect over Bluetooth** or **Check over Bluetooth** for a Wildlife Network Base you added, and only to talk to that Base: it reads the Base's status and its bird detections, never audio. It looks only for Wildlife Network Bases, never scans in the background and does not use Bluetooth to find your location. On Android 12 and later this is the "Nearby devices" permission; on Android 11 and earlier the system calls it location, because any Bluetooth search needs that permission there. The Base's setup code is never sent: the app proves it knows the code, and what the Base sends after that is encrypted. Over Wi-Fi, a Base with version 0.5.0 or later gets a token worked out from the setup code instead of the code itself. The detections then go to the same outbox as a pickup over Wi-Fi. To give each phone its own place in the Base's queue, the app sends the Base a random id made on your phone the first time you collect; it says nothing about you or the phone and goes only to Bases you collect from. A phone that did not set the Base up gets the Base's Wildlife Network key from it, after proving it knows the setup code, and keeps it with the Base's other settings in the phone's secure storage.

## Microphone and location
BirdEcho does not use the microphone.

Location is used only when you tap **Use this phone's location** while adding a Wildlife Network Base or changing where a Base stands (and, once you have allowed it, to fill in the Add a Base form when it opens). The app reads the position once, while it is open, never in the background. It is rounded to 2 decimals (about 1 km) straight away; only that rounded position is kept with the Base's settings on the phone and sent to the Base, which uses it as the place of its detections on Wildlife Network. If you do not allow location, the app starts from your approximate area (see above) or you type the coordinates. The F-Droid version does not use location at all.

## Notifications
Rare-species and favorite alerts are local notifications created on the phone. No push service is used.

## Children
BirdEcho is not directed at children and collects no personal information from anyone.

## Contact
Questions: open an issue at https://github.com/arunrajiah/birdecho/issues or email arunrajiah@gmail.com.
