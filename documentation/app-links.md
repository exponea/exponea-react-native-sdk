---
title: Links for React Native SDK
slug: react-native-sdk-links
category:
  uri: /branches/2/categories/guides/Developers
parent:
  uri: react-native-sdk
content:
  excerpt: >-
    Track Android App Links and iOS Universal Links in your app using the React
    Native SDK
---

Android App Links and iOS Universal Links allow the links you send through {user.mkg} to open directly in your mobile application without any redirects that would hinder your users' experience.

For details on how App Links and Universal Links work and how they can improve your users' experience, refer to the [Universal Links](https://documentation.bloomreach.com/engagement/docs/universal-link) section in the Campaigns documentation.

This page describes the steps required to track incoming App Links and Universal Links in your app using the React Native SDK.

## Track App Links and Universal Links

Before you can track incoming links using the SDK, you must set up your application to be able to process said links. Follow the instructions in [Linking](https://reactnative.dev/docs/linking) in the official React Native documentation.

Once your app is able to process incoming links, you can use the SDK to track them to {user.mkg} following the instructions for [Android](#android) and [iOS](#ios) below.

> 👍
>
> When the application is opened by an App Link or Universal link while there is no session active, the newly started session will contain tracking parameters from the link.

### Android

To track Android App Links to {user.mkg}, you must add two methods to `android/app/src/main/java/com/exponea/example/MainActivity.java` that will respond to incoming intents:

```java
package com.exponea.example;

import android.content.Intent;
import android.os.Bundle;
import android.os.PersistableBundle;
import androidx.annotation.Nullable;
import com.exponea.ExponeaModule;
import com.facebook.react.ReactActivity;

public class MainActivity extends ReactActivity {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  @Override
  protected String getMainComponentName() {
    return "example";
  }

 // Add following 2 methods:
  @Override
  protected void onCreate(Bundle savedInstanceState) {
    ExponeaModule.Companion.handleCampaignIntent(getIntent(), getApplicationContext());
    super.onCreate(savedInstanceState);
  }

  @Override
  public void onNewIntent(Intent intent) {
    ExponeaModule.Companion.handleCampaignIntent(intent, getApplicationContext());
    super.onNewIntent(intent);
  }
}
```

> ❗️
>
> NOTE: Calling `ExponeaModule.Companion.handleCampaignIntent` is allowed before SDK initialization in case the SDK was previously initialized. In such a case, `ExponeaModule.Companion.handleCampaignIntent` will track events with the configuration of the last initialization. Please consider to do SDK initialization in `ReactActivity::onCreate` before SDK initialization to apply a fresh configuration in case of an update of your application .

### iOS

To track iOS Universal Links to {user.mkg}, forward the `NSUserActivity` that the system delivers to the SDK. Which delegate receives it depends on your app's lifecycle:

- **UIScene lifecycle** (your `Info.plist` contains `UIApplicationSceneManifest`): UIKit delivers universal links and custom URL schemes to your `SceneDelegate`. It doesn't call `AppDelegate.application(_:continue:restorationHandler:)` for universal links. Apps built with the iOS 27 SDK must adopt this lifecycle.
- **Legacy AppDelegate lifecycle** (no scene manifest): UIKit delivers universal links and custom URL schemes to your `AppDelegate`.

> ❗️
>
> The SDK version 3.0.0 removes the `ExponeaRNAppDelegate` base class that handled this through a `super` call. Track the campaign click directly, as shown below.

For details about the native behavior, see the [native iOS SDK universal links documentation](https://documentation.bloomreach.com/engagement/docs/ios-sdk-universal-links).

#### UIScene lifecycle (recommended for iOS 27+)

Subclass `ExponeaSceneDelegate` from the native iOS SDK and call `super`. It tracks universal links on cold launch (from `connectionOptions.userActivities`) and on warm launch (`scene(_:continue:)`).

A React Native app also needs to:

- **Start React Native from the scene.** Create the window from the `UIWindowScene` and start React Native in `scene(_:willConnectTo:options:)` instead of `application(_:didFinishLaunchingWithOptions:)`.
- **Pass the scene's `connectionOptions` to React Native.** Under UIScene, the `launchOptions` in `didFinishLaunchingWithOptions` don't contain the launch URL. To make `Linking.getInitialURL()` return the launch URL on cold launch, use the approach for your React Native version. On React Native 0.88 and later, start React Native with `startReactNative(withModuleName:in:connectionOptions:)`. On React Native 0.83 to 0.87, which lack that method, pass `ExponeaSceneHandler.launchOptions(from: connectionOptions)` as `launchOptions` instead.
- **Forward links to `RCTLinkingManager`.** Pass universal links from `scene(_:continue:)` and custom URL schemes from `scene(_:openURLContexts:)` so the JavaScript `Linking` API receives them.
- **Remove `application(_:continue:restorationHandler:)` from your `AppDelegate`.** UIKit no longer calls this method, but the SDK calls it before your scene delegate when it opens a universal link itself, from a push notification, in-app message, content block, or App Inbox message. On React Native 0.88 and later, `RCTLinkingManager.application(_:continue:restorationHandler:)` ignores the call in an app that uses UIScene, so a method that returns `true` keeps those links from the JavaScript `Linking` API.

The following `SceneDelegate` follows the React Native 0.88 template. It subclasses `ExponeaSceneDelegate`, so a separate object acts as the React Native factory delegate:

```swift
import UIKit
import React
import React_RCTAppDelegate
import ReactAppDependencyProvider
import ExponeaSDK

class SceneDelegate: ExponeaSceneDelegate {
  var window: UIWindow?
  var reactNativeDelegate: ReactNativeDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  override func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    super.scene(scene, willConnectTo: session, options: connectionOptions) // cold launch tracking

    guard let windowScene = scene as? UIWindowScene else {
      return
    }

    let delegate = ReactNativeDelegate()
    delegate.dependencyProvider = RCTAppDependencyProvider()
    let factory = RCTReactNativeFactory(delegate: delegate)
    reactNativeDelegate = delegate
    reactNativeFactory = factory

    let window = UIWindow(windowScene: windowScene)
    self.window = window
    factory.startReactNative(
      withModuleName: "YourAppName",
      in: window,
      connectionOptions: connectionOptions
    )
  }

  override func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    super.scene(scene, continue: userActivity) // warm launch tracking
    RCTLinkingManager.scene(scene, continue: userActivity)
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    RCTLinkingManager.scene(scene, openURLContexts: URLContexts)
  }
}

class ReactNativeDelegate: RCTDefaultReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    self.bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
#else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
```

On React Native 0.83 to 0.87, `startReactNative(withModuleName:in:connectionOptions:)` and the `RCTLinkingManager.scene` methods aren't available. Instead, start React Native with the launch options that `ExponeaSceneHandler` rebuilds, and forward links with the `RCTLinkingManager.application` methods. The factory can live in your `SceneDelegate`, as above, or in your `AppDelegate`:

```swift
import class react_native_exponea_sdk.ExponeaSceneHandler

// In scene(_:willConnectTo:options:), after super and the window setup:
factory.startReactNative(
  withModuleName: "YourAppName",
  in: window,
  launchOptions: ExponeaSceneHandler.launchOptions(from: connectionOptions)
)

// In scene(_:continue:), after super:
RCTLinkingManager.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })

// In scene(_:openURLContexts:):
for context in URLContexts {
  RCTLinkingManager.application(UIApplication.shared, open: context.url, options: [:])
}
```

Register the scene delegate in your `Info.plist`:

```xml
<key>UIApplicationSceneManifest</key>
<dict>
  <key>UIApplicationSupportsMultipleScenes</key>
  <false/>
  <key>UISceneConfigurations</key>
  <dict>
    <key>UIWindowSceneSessionRoleApplication</key>
    <array>
      <dict>
        <key>UISceneConfigurationName</key>
        <string>Default Configuration</string>
        <key>UISceneDelegateClassName</key>
        <string>$(PRODUCT_MODULE_NAME).SceneDelegate</string>
      </dict>
    </array>
  </dict>
</dict>
```

Keep handling push notifications in your `AppDelegate`. For a complete implementation, see the example app's [`SceneDelegate.swift`](https://github.com/exponea/exponea-react-native-sdk/blob/main/example/ios/ExponeaExample/SceneDelegate.swift) and [`AppDelegate.swift`](https://github.com/exponea/exponea-react-native-sdk/blob/main/example/ios/ExponeaExample/AppDelegate.swift). The example app's `SceneDelegate` contains both variants behind the `RN_0_88_OR_LATER` Swift compilation condition. Its `Podfile` defines the condition from the installed React Native version, so the example builds on the whole supported range.

> 📘
>
> Use `import class react_native_exponea_sdk.ExponeaSceneHandler` instead of importing the whole module. Some of the module's public types, such as `ExponeaError`, share names with types in `ExponeaSDK`, which makes them ambiguous.

If you can't subclass `ExponeaSceneDelegate`, call `Exponea.shared.handleUniversalLink(_:)` manually in both callbacks:

```swift
func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
  if let userActivity = connectionOptions.userActivities.first(where: { $0.activityType == NSUserActivityTypeBrowsingWeb }) {
    Exponea.shared.handleUniversalLink(userActivity)
  }
  // ... start React Native as shown above
}

func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
  Exponea.shared.handleUniversalLink(userActivity)
  RCTLinkingManager.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
}
```

> ❗️
>
> If your scene delegate implements `scene(_:continue:)` for another reason, such as Handoff, it must still call `super` or `Exponea.shared.handleUniversalLink(_:)`. When your `AppDelegate` doesn't handle universal links, the SDK opens universal links from push notifications, in-app messages, content blocks, and App Inbox messages by calling your scene delegate's `scene(_:continue:)`. If that method doesn't forward the link to the SDK, the SDK doesn't track the click and the link doesn't open.

#### Legacy AppDelegate lifecycle

If your app doesn't use `UIApplicationSceneManifest`, implement `application(_:continue:restorationHandler:)` in your `AppDelegate.swift` file:

```swift
import ExponeaSDK

func application(
  _ application: UIApplication,
  continue userActivity: NSUserActivity,
  restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
) -> Bool {
  let tracked = Exponea.shared.handleUniversalLink(userActivity)
  let linked = RCTLinkingManager.application(
    application,
    continue: userActivity,
    restorationHandler: restorationHandler
  )
  return linked || tracked
}
```

`Exponea.shared.handleUniversalLink(_:)` tracks the campaign click only for `NSUserActivityTypeBrowsingWeb` activities that have a URL.

> ❗️
>
> Remove this method when you migrate to UIScene. The SDK calls it before your scene delegate when it opens a universal link itself, from a push notification, in-app message, content block, or App Inbox message. If the method returns `true`, the SDK doesn't deliver the link to your scene delegate. On React Native 0.88 and later, the link then doesn't reach the JavaScript `Linking` API, because `RCTLinkingManager.application(_:continue:restorationHandler:)` ignores the call in an app that uses UIScene. If the method tracks the click and returns `false`, the SDK also delivers the link to your scene delegate, which tracks the click a second time.
