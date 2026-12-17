---
title: Release notes for React Native SDK
slug: react-native-sdk-release-notes
category:
  uri: /branches/2/categories/guides/Developers
parent:
  uri: react-native-sdk
content:
  excerpt: Exponea React Native SDK release notes
---

> 📘
>
> Refer to the [React Native SDK version update guide](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-version-update) for details on updating to the next major version.

## Release Notes for 4.5.0

#### December 17, 2026

- Changed:
  - Updates the native Android SDK to version 5.6.0.
  - Updates the native iOS SDK to version 5.3.0. In bare React Native apps, change the `:tag` to `5.3.0` on the `ExponeaSDK` line and on every `ExponeaSDK-Notifications` line in your `Podfile`. Then run `pod install`. Expo apps get the change from the config plugin when they run `expo prebuild`. For details, see [SDK version update](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-version-update#update-to-version-450-or-higher).
  - Changes how the SDK loads in-app messages. For details, see the [SDK version update guide](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-version-update#update-to-version-450-or-higher).
  - Loads in-app messages from a catalog that has no content. When an event triggers a message, the SDK requests its content, and the server applies the audience filter and A/B test at that moment. This reduces the data downloaded up front.
  - Doesn't show a message whose content isn't loaded yet when there's no network connection. To keep the previous behavior, set `inAppMessagesOfflineEnabled` to `true` in the configuration.
  - Returns a cached App Inbox message from `fetchAppInboxItem` on Android without a network request, including when the device is offline.
  - Stops exporting the push notification tracking activities on Android, so other apps can no longer start them.
- Added:
  - Adds the `inAppMessagesOfflineEnabled` configuration parameter (default `false`). Set it to `true` to load all in-app messages for the current customer with their content up front. The SDK can then show them without a network connection, as in earlier versions. For details, see [Configuration](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-configuration).
  - Adds a section on catalog loading and delivery to the [in-app messages](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-in-app-messages#catalog-loading-and-delivery) documentation.
  - Adds an `In-app messages offline mode` switch to the example apps.
- Fixed:
  - Fixes `InAppContentBlocksPlaceholder` on Android sometimes staying collapsed, with zero height, after its content loaded.
  - Fixes `ContentBlockCarouselView` on iOS re-rendering every time the carousel moved to another content block, even when its height didn't change. In debug builds, this could crash the app while the user scrolled. `ContentBlockCarouselView` and `InAppContentBlocksPlaceholder` now re-render only when the reported height changes.
  - Fixes `scrollDelay={0}` not turning off automatic scrolling in `ContentBlockCarouselView` on iOS.
  - Includes the fixes from the native Android SDK 5.6.0 update. For details, see the [Android SDK release notes](https://documentation.bloomreach.com/engagement/docs/android-sdk-release-notes).
  - Includes the fixes from the native iOS SDK 5.3.0 update. For details, see the [iOS SDK release notes](https://documentation.bloomreach.com/engagement/docs/ios-sdk-release-notes).

## Release Notes for 4.4.0

#### December 07, 2026

- Changed:
  - Updates the native iOS SDK to version 5.2.0.
  - Installs the native iOS SDK from its GitHub repository instead of CocoaPods trunk. CocoaPods trunk became read-only on December 2, 2026, and native iOS SDK 5.1.0 is the last version published there. Your app keeps using CocoaPods.
  - Requires `Podfile` changes in bare React Native apps. Add the `ExponeaSDK` pod to the app target of your `Podfile` with `:git` and `:tag`. Change the `ExponeaSDK-Notifications` pod in your notification extension targets to the same form. Then run `pod update ExponeaSDK ExponeaSDK-Notifications` once. Expo apps get the change from the config plugin when they run `expo prebuild`. For details, see [SDK version update](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-version-update).
  - Updates the setup, iOS push notifications, Expo, and version update guides for the new `Podfile` lines.
- Added:
  - Adds support for React Native 0.88, so the SDK is compatible with React Native 0.83.0 to 0.88.x.
  - Adds experimental support for Expo SDK 58 development builds, in addition to Expo SDK 57. The config plugin supports the `SceneDelegate` that Expo SDK 58 generates and forwards universal links through it. For details, see [Expo support](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-expo).
  - Adds a warning during `pod install` when the `Podfile` doesn't install the native iOS SDK pods from GitHub, or installs them at a version other than the one this SDK release requires. The warning prints the lines to use.
  - Makes the Expo config plugin update existing native iOS SDK pod lines to the required version when you run `expo prebuild --no-clean`.
  - Updates the example apps to React Native 0.88.1 and Expo SDK 58.
- Fixed:
  - Fixes a CocoaPods dependency conflict with libraries that require a newer `AnyCodable-FlightSchool`. The SDK now accepts versions from 0.4 up to, but not including, 1.0.
  - Includes the iOS fixes from the native iOS SDK 5.2.0 update. For details, see the [iOS SDK release notes](https://documentation.bloomreach.com/engagement/docs/ios-sdk-release-notes).

## Release Notes for 4.3.0

#### November 18, 2026

- Added:
  - Updates the native Android SDK to version 5.5.0.
  - Updates the native iOS SDK to version 5.1.0.
  - Adds `Exponea.inAppContentBlocksController`, a runtime controller for in-app content blocks. Its `prefetch`, `availability`, and `invalidate` methods let you prefetch placeholders whose IDs are only known at runtime, make time-bounded rendering decisions, and evict content that has changed. The controller is `null` until `configure()` succeeds and after `stopIntegration()`. For details, see [In-app content blocks](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-in-app-content-blocks#control-in-app-content-blocks-at-runtime).
  - Adds the `InAppContentBlockAvailability` and `InAppContentBlockInvalidateMode` enums and the `RuntimeInAppContentBlockController` and `InAppContentBlockAvailabilityDecision` types.
  - Adds experimental support for Expo SDK 57 development builds through a packaged Expo config plugin. The plugin configures the native projects at build time. On Android, it sets up Firebase push notifications. On iOS, it sets up APNs push notifications, rich push notification extensions, and universal links. It works with EAS Build and alongside `expo-notifications`. Expo Go and Huawei push aren't supported. For details, see [Expo support](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-expo).
  - Adds `expo` as an optional peer dependency.
  - Adds an Expo example app (`example_expo`) that demonstrates the config plugin.
  - Adds a notice to the setup, iOS push notifications, and version update guides about a planned release that will include the native iOS SDK in the npm package. CocoaPods trunk becomes read-only on December 2, 2026. Native iOS SDK 5.1.0 is planned to be the last version published there. Later native iOS SDK versions, including bug fixes and security fixes, won't be published to CocoaPods trunk. This release still installs the native iOS SDK from CocoaPods trunk, and existing builds keep working.
  - Adds guidance to those guides on preparing for the update. Keep using CocoaPods, and don't add the native iOS SDK through Swift Package Manager. Plan for the minimum Xcode version, and remove any explicit `pod 'ExponeaSDK'` line. Expo apps that regenerate `ios/` get the `Podfile` change from the config plugin. For details, see [SDK version update](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-version-update).
  - Updates the setup and iOS push notifications documentation to use the packaged Expo config plugin instead of the custom config plugin examples.
- Fixed:
  - Fixes `getSegments()` on iOS never resolving when the backend returns an empty response or leaves out the requested category. This fix comes with the native iOS SDK 5.1.0 update.
  - Fixes App Inbox `opened` and `clicked` tracking on iOS.

## Release Notes for 4.2.1

#### October 14, 2026

- Fixed:
  - Fixes an Android build failure when the app uses React Native 0.83 or 0.84.

## Release Notes for 4.2.0

#### October 08, 2026

- Added:
  - Adds support for React Native 0.87.
  - Updates the native Android SDK to version 5.4.0.
  - Updates the native iOS SDK to version 5.0.0, which raises the native SDK's minimum iOS deployment target to 15.0. The React Native SDK still requires iOS 15.1 or higher.
  - Adds support for the iOS UIScene lifecycle, including the `ExponeaSceneHandler` helper for passing launch options from a `SceneDelegate`. Apple requires the UIScene lifecycle for apps built with the iOS 27 SDK. For migration instructions, see the [SDK version update guide](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-version-update#update-to-version-420-or-higher).
  - Adds the `registerLoggerCallback` and `unregisterLoggerCallback` methods to receive native SDK logs in JavaScript. These methods work on Android only and have no effect on iOS.
  - Adds a new example app.
  - Adds documentation for Android Auto Backup rules to the setup guide.
- Fixed:
  - Fixes iOS push notification opens being tracked twice and push notification actions running twice. The SDK now tracks push notification tokens and opens only through the required `AppDelegate` calls. For details, see the [SDK version update guide](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-version-update#update-to-version-420-or-higher).
  - Fixes `registerSegmentationDataCallback` to allow multiple callbacks for the same category, and `unregisterSegmentationDataCallback` to remove the correct callback instance.
  - Fixes iOS in-app content blocks and carousels not reloading after the component is remounted.
  - Fixes the iOS content block carousel ignoring `overrideDefaultBehavior`.
  - Fixes outdated `ExponeaRNAppDelegate` references in the iOS documentation.

## Release Notes for 4.1.0

#### August 25, 2026

- Added:
  - Updates the native Android SDK to version 5.3.0.
  - Updates the native iOS SDK to version 4.3.0.
  - Adds the `Exponea.customerCookie` documentation with usage examples.
- Fixed:
  - Fixes the JSON parser to properly handle nested maps and arrays in event properties.
  - Fixes carousel content block sort and reload race conditions on iOS.
  - Fixes iOS push notification listeners not being restored after SDK reinitialization.
  - Fixes App Inbox TurboModule bridging issues, a race condition in `flushData()`, and event delivery to the main thread on iOS.
  - Fixes `identifyCustomer` rejecting empty `CustomerIdentity` objects.
  - Fixes the Android `InAppContentBlocksPlaceholder.onActionClicked` delivering an undefined action object instead of a properly parsed action.

## Release Notes for 4.0.0

#### June 26, 2026

- Added:
  - Adds support for {user.dh} event streams integration with optional SDK auth token authorization.
  - Updates the native Android SDK to version 5.2.1.
  - Updates the native iOS SDK to version 4.2.0.
  - Adds the `regenerateDeviceIdOnAnonymize` configuration parameter to generate a new `device_id` when calling `anonymize()`.
  - Deprecates the top-level `requirePushAuthorization` configuration parameter in favor of `ios.requirePushAuthorization`.
  - Updates documentation for `notification_state` event tracking and push notification configuration.
- Fixed:
  - Fixes Android push notification open event parsing that emitted a native object instead of a JSON string and silently dropped numeric `additionalData` fields.
  - Fixes podspec configuration for `USE_FRAMEWORKS=static` iOS builds.

## Release Notes for 3.1.0

#### May 13, 2026

- Added:
  - Adds `allowWebViewCookies` configuration parameter for Android to control cookie usage in WebViews.
  - Adds support for React Native 0.85.2.
- Fixed:
  - Fixes iOS App Inbox returning undefined for message timestamps and content fields in the TurboModule architecture.
  - Fixes iOS App Inbox button not responding to taps.
  - Fixes build error in Expo managed workflow with static library builds.
  - Fixes in-app message tracking, missing enum exports, and TurboModule compatibility.

## Release Notes for 3.0.0

#### April 13, 2026

- Breaking:
  - Complete SDK rewrite using React Native's [TurboModules](https://reactnative.dev/docs/the-new-architecture/pillars-turbomodules) architecture. Requires React Native 0.82 or higher and the New Architecture enabled in your app. Refer to the [SDK version update guide](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-version-update#update-from-version-2xx-to-3xx) for migration instructions.
  - `LogLevel.DEBUG` wire value changed from `'DEBUG'` to `'DBG'` to avoid iOS `#define DEBUG` preprocessor conflict. Code using the `LogLevel.DEBUG` enum constant is unaffected; only code that hardcodes the string `'DEBUG'` must be updated.
  - In-app message tracking methods (`trackInAppMessageClick`, `trackInAppMessageClose`, and their `WithoutTrackingConsent` variants) now accept `string | null` instead of `string | undefined` for `buttonText` and `buttonUrl` parameters.
- Added:
  - Adds cross-platform `requestPushAuthorization()` method, replacing the iOS-only `requestIosPushAuthorization()`.
  - Adds named function exports for all SDK methods, enabling tree-shaking.
  - Updates build system to `react-native-builder-bob` with Yarn 4 and Turborepo.
- Deprecated:
  - `requestIosPushAuthorization()` is deprecated. Use `requestPushAuthorization()` instead.

## Release Notes for 2.7.0

#### March 16, 2026

- Added:
  - Updates native Android SDK to version 4.10.0.
  - Updates native iOS SDK to version 3.11.0.
  - Updates Example App's universal and app links to new domain.
  - Adds requirePushAuthorization parameter for Android configuration function.
  - Adds support for React Native 0.81.6.
  - Enables precompiled headers for iOS to speed up builds.
- Fixed:
  - Fixes carousel sorting by adding default function when custom function isn't provided.

## Release Notes for 2.6.0

#### December 15, 2025

- Added:
  - Adds documentation for major push notification updates, including notification state event as a new token tracking method, Application ID configuration, and migration requirements for the Multiple mobile apps feature.
  - Updates native Android SDK to version 4.8.0.
  - Updates native iOS SDK to version 3.9.0.
  - Updates Example App's application and bundle ID and Firebase Cloud Messaging (FCM)/Huawei Mobile Services (HMS) integration configuration.

## Release Notes for 2.5.0

#### November 05, 2025

- Added:
  - Adopts the Multiple Mobile Apps/Devices feature.
  - Adds support for React Native 0.81.4 and newer versions.
  - Replaces age with timestamp for tracked events.
- Fixed:
  - Fixes vulnerability for HTTP response header manipulation.
  - Upgrades dependencies, including brace library, to address security vulnerability.

## Release Notes for 2.4.0

#### September 30, 2025

- Added:
  - Updates native iOS SDK to version 3.7.0.
- Fixed:
  - Fixes Xcode 26 build issues related to 'performAndWait' method.

## Release Notes for 2.3.0

#### September 11, 2025

- Added:
  - Adds support for React Native from 0.77.0 to 0.81.3
  - Improves documentation notes about using identifyCustomer with soft ID and local cache
  - Adds a new stopIntegration method for improved SDK integration management and clears all locally stored data
  - Postpones all SDK method invocations until SDK has been fully initialized
  - Upgrades native SDKs to iOS 3.6.0 and Android 4.5.0
  - Brings AppDelegate implementation in Swift to support Expo 53 build process
- Fixed:
  - Fixes documentation notes about minSdkVersion to 24 to match current Android configuration
  - Sends internal events only when listener and communication are active to prevent errors during native-to-React communication
  - Changes PushReceiver broadcast receiver to internal visibility to fix vulnerability issued as CWE-926
  - Fixes minor issues in example-app.md due to broken links

## Release Notes for 2.2.0

#### May 06, 2025

- Added:
  - Describes the SDK integration and Rich Push Notifications configuration for Expo managed application.
  - Adds support for React Native 0.78.2.
  - Adds support for multiple In-App Content Blocks in the same placeholder through ContentBlockCarouselView. The SDK will loop through the content blocks one at a time in order of the configured Priority.
  - Adds rich styling support for native in-app messages.
  - Updates native iOS SDK to 3.4.0 and native Android SDK to 4.4.0.
  - Adds documentation improvements.
- Fixed:
  - Fixes segmentations listener registration on RN side.
  - Fixes and updates some links in documentation.

## Release Notes for 2.1.0

#### January 23, 2025

- Added:
  - Adds support for React Native 0.76.6.
  - Increases the minimum supported Android API level to 24.
  - Increases the minimum supported iOS SDK version to 15.1.

## Release Notes for 2.0.0

#### October 17, 2024

- Added:
  - Updates native iOS SDK to 3.0.0 and native Android SDK to 4.0.1.
  - Improves the behavior of the Segmentation API’s getSegments method.
  - Adds a manualSessionAutoClose configuration parameter to override automatic session end tracking for open sessions when sessionStart is called multiple times.
  - Updates the default session timeout to 60 seconds.
  - Adds the identification of Cancel button clicks in In-app message close events and inclusion of the button label in the tracked event.
  - Adds React Native-specific message service implementation details to push notification documentation.
  - Adds documentation improvements.

## Release Notes for 1.9.0

#### September 10, 2024

- Added:
  - Introduces improved SDK documentation at [documentation.bloomreach.com](https://documentation.bloomreach.com)
  - Adds support for React Native 0.74.5.
    - Enables React Native’s New Architecture through the interop layer.
- Fixed:
  - Fixes incorrectly mapped parameters in the push notification tracking methods.
  - Fixes an issue where the application would hang due to an unresolved Promise.

## Release Notes for 1.8.2

#### July 02, 2024

- Fixed:
  - Fixes an issue with Segmentation API for not supported event type - Segmentation API refactored to be compatible with native modules

## Release Notes for 1.8.1

#### June 20, 2024

- Features
  - Native iOS SDK updated to 2.26.2 and Android to 3.14.0
- Bug Fixes
  - Fixed: SDK Privacy manifest value is assigned under wrong key (in native iOS SDK)

## Release Notes for 1.8.0

#### April 30, 2024

- Features
  - Segmentation API feature support
  - Case of using RCTAppDelegate described more deeply in documentation
  - How to run example app documentation update

## Release Notes for 1.7.0

#### April 12, 2024

- Features
  - ReactNative support increased to 0.73.6
  - In-app content blocks behaviour handler added
  - Android PUSH notification permission request support
- Bug Fixes
  - Fixed: Duplicate projectToken in configuration example in configuration.md docu

## Release Notes for 1.6.1

#### March 21, 2024

- Features
  - Native iOS SDK updated to 2.24.0 version
- Bug Fixes
  - Fixed: Native iOS SDK - SDK notifies initialization finish prematurely and causes ignoring of postponed SDK API methods

## Release Notes for 1.6.0

#### November 29, 2023

- Features
  - In-app content block feature has been added into SDK
  - ReactNative support increased to 0.72.7
  - Anonymize feature has been described with more details in documentation
  - PUSH notification Payload structure has been documented
  - PUSH handling described with more details in documentation
  - Tracking of PUSH token has been described with more details in documentation
- Bug Fixes
  - Fixed: HMS token usage example in docu misused methods for GMS

## Release Notes for 1.5.2

#### July 13, 2023

- Features
  - Native iOS SDK updated to 2.16.4 version to XCode 14.3 support
- Bug Fixes
  - Fixed: Peer dependency to react was invalid

## Release Notes for 1.5.1

#### June 08, 2023

- Features
  - App Inbox styling used directly from native SDKs
- Bug Fixes
  - Fixed: Swift path fixed for XCode14.2+ in iOS part
  - Fixed: RN 71.8 has been used for any Android build; Now a REACT_NATIVE_VERSION guides a build process
  - Fixed: Android app build was crashing because of unnecessary codegenConfig
  - Fixed: Adding of Firebase dependency was missing from migration documentations

## Release Notes for 1.5.0

#### May 23, 2023

- Features
  - Native SDK updated - Android to 3.6.1 and iOS to 2.16.2
  - ReactNative support increased to 0.71.8
  - API has been extended to match native SDKs as much as possible (additional tracking of Inapp messages, App Inbox, Push token and notifications)
  - Added InApp messages callback handler to define your customised message action handling

## Release Notes for 1.4.0

#### April 04, 2023

- Features
  - Native SDK updated - Android to 3.5.0 (Now we are able to show PUSH notification without requirement of runtime SDK init (from killed state), all events will be tracked)
  - Support section added to main Readme

## Release Notes for 1.3.1

#### March 07, 2023

- Bug Fixes
  - Fixed: Updates iOS SDK with AppInbox detail layout fixes

## Release Notes for 1.3.0

#### February 27, 2023

- Features
  - Added App Inbox feature with PUSH and HTML - Inbox message type support
  - Added support for Customer token authorization

## Release Notes for 1.2.0

#### December 08, 2022

- Features
  - Native SDK updated - Android to 3.2.1 and iOS to 2.13.1
  - Added Configuration flag to be able to disable tracking of default properties along with customer properties
  - Guiding documentation added for Push notification update after certain circumstances
  - Added documentation notes about tracking consent according to DSGVO/GDPR

## Release Notes for 1.1.2

#### December 06, 2022

- Features
  - React native upgraded to max supported version 0.70.6
  - Android minimal API increased to 21
  - iOS minimal SDK increased to 12.4
- Bug Fixes
  - Fixed: License established to MIT in npmjs

## Release Notes for 1.1.1

#### October 07, 2022

- Bug Fixes
  - Fixed: Native iOS SDK updated for Webview configuration setup compatible with swift5.7
  - Fixed: Unit tests and lint fixes due to the latest changes

## Release Notes for 1.1.0

#### September 01, 2022

- Features
  - Added a support of HTML InApp messages
  - Shows a warn log for developer if old SDK version is used
- Bug Fixes
  - Fixed: Version upgrade guide is linked from README and Release Notes documentations
  - Fixed: License established to MIT
  - Fixed: Duplicated push open action track is not called on app cold start

## Release Notes for 1.0.0

#### February 15, 2022

- Features
  - React native upgraded to 0.67
  - Native Android SDK updated to 3.0.2 - [Android SDK Release notes](https://github.com/exponea/exponea-android-sdk/blob/main/Documentation/release-notes.md)
  - Native iOS SDK updated to 2.11.2 - [iOS SDK Release notest](https://documentation.bloomreach.com/engagement/docs/ios-sdk-release-notes#release-notes-for-2112)
  - Gradle 7 support
- Bug Fixes
  - Fixed: Android 12 issues

## Release Notes for 0.5.2

#### July 12, 2021

- Features
  - Native iOS SDK updated to 2.11.1
  - Native Android SDK updated to 2.9.5
  - Android push icon and accent color can now be specified in a more user-friendly way (by resource name instead of resource ID integer). New configuration parameters are available - `pushIconResourceName` and `pushAccentColorName`. In addition, accent color can be set with RGBA channels using the new configuration parameter `pushAccentColorRGBA`.

## Release Notes for 0.5.1

#### May 31, 2021

- Features
  - Documentation improvements
  - Native iOS SDK updated to 2.11.0
  - Native Android SDK updated to 2.9.4
  - React native upgraded to 0.64
- Bug Fixes
  - Fixed: ExponeaAppDelegate renamed to ExponeaRNAppDelegate to avoid swift compiler error "'ExponeaAppDelegate' has different definitions in different modules"

## Release Notes for 0.5.0

#### January 08, 2021

- Features
  - Universal link/App link tracking added. There is some setup required that is described in [documentation](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-links)
- Bug Fixes
  - Fixed: All user defined data is now forwarded to Javascript when fetching recommendations on iOS
  - **BREAKING CHANGE:**
    The SDK now processes notification open events that start the application on iOS. Before, the app had to running and minimized for the notification to be processed. To respond to notifications that start the application, the SDK needs to run some processing in `application:didFinishLaunchingWithOptions`.
    `ExponeaAppDelegate` now implements this method where it processes the notification and sets notification center delegate. Your `AppDelegate application:didFinishLaunchingWithOptions` now requires a **call to super** `[super application:application didFinishLaunchingWithOptions:launchOptions];`. Calling `[UNUserNotificationCenter currentNotificationCenter].delegate = self;` is no longer required. See [iOS push notifications documentation](https://documentation.bloomreach.com/engagement/docs/react-native-sdk-push-ios) for more details.

## Release Notes for 0.4.1

#### January 04, 2021

- Version 0.4.0 is a bad release that contains development Cocoapods. This version is just a re-release of 0.4.0

## Release Notes for 0.4.0 (DEPRECATED)

#### November 23, 2020

- Features
  - Native iOS SDK updated to 2.9.3
  - Native Android SDK updated to 2.9.0
  - Added runtime configuration of default properties

## Release Notes for 0.3.0

#### October 07, 2020

- Features
  - Native iOS SDK updated to 2.9.2
  - Native Android SDK updated to 2.8.3

### Release Notes for 0.2.0

#### August 11, 2020

- Features
  - Documentation improvements
  - Native iOS SDK updated to 2.8.1
  - Native Android SDK updated to 2.8.0

### Release Notes for 0.1.0

#### July 2, 2020

- Features
  - Initial release with with (almost)feature-complete functionality of the mobile SDKs.
