# Changelog

All notable changes to BloxBot are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.18.0] - 2026-12-20

### Added

- Add an Image generation tab in Settings to pick the AI model BloxBot uses for images, from connected providers or a custom provider. Custom provider models can be marked as text or image models.

## [0.17.1] - 2026-12-20

### Fixed

- Custom provider and provider sign-in dialogs scroll when their content is taller than the window.

## [0.17.0] - 2026-12-20

### Added

- Add Indonesian and English, with Indonesian as the default. Change it in Settings → Appearance.
- Custom providers can have several models, all listed under the same provider.

### Fixed

- Fix adding a custom provider failing with "Integration not found" while OpenCode reloads its configuration.

## [0.16.0] - 2026-12-20

### Added

- Add custom providers in Settings → Providers with a name, base URL, API key, and model.

## [0.15.2] - 2026-11-22

### Added

- API-key connections can use a custom compatible base URL in Settings → Providers.
